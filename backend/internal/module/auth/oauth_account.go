package auth

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
)

const (
	oauthUsernamePrefix      = "user_"
	oauthUsernameRandomLen   = 10
	oauthUsernameAlphabet    = "abcdefghijklmnopqrstuvwxyz0123456789"
	maxOAuthUsernameAttempts = 5
	oauthDefaultNickname     = "用户"
)

var (
	errOAuthUsernameCollision = errors.New("第三方账号用户名冲突")
	errOAuthIdentityRace      = errors.New("第三方身份并发绑定")
)

// findOrCreateOAuthAccount 按第三方身份查找账号，未绑定时原子创建纯 OAuth C 端账号与身份绑定。
func (s *Service) findOrCreateOAuthAccount(ctx context.Context, provider pkgauth.AuthMethod, external *oauthpkg.ExternalIdentity) (*account.UserAccount, error) {
	existing, err := s.findOAuthAccount(ctx, provider, external.Subject)
	if err == nil {
		return existing, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("查询第三方身份失败: %w", err)
	}

	nickname := normalizeOAuthNickname(external)
	for attempt := 0; attempt < maxOAuthUsernameAttempts; attempt++ {
		username, err := generateOAuthUsername()
		if err != nil {
			return nil, err
		}
		var result *account.UserAccount
		err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
			txIdentities := s.identities.WithTx(tx)
			bound, err := txIdentities.FindByProviderSubject(ctx, provider, external.Subject)
			if err == nil {
				acc, err := s.accounts.WithTx(tx).FindByID(ctx, bound.AccountID)
				if err != nil {
					return fmt.Errorf("查询已绑定账号失败: %w", err)
				}
				result = acc
				return nil
			}
			if !errors.Is(err, gorm.ErrRecordNotFound) {
				return fmt.Errorf("复查第三方身份失败: %w", err)
			}

			candidate := &account.UserAccount{
				Username:     username,
				PasswordHash: nil,
				Nickname:     nickname,
				AvatarPath:   "",
				AccountType:  pkgauth.AccountTypeUser,
				Role:         pkgauth.RoleUser,
				Status:       account.StatusActive,
			}
			if err := s.accounts.WithTx(tx).Create(ctx, candidate); err != nil {
				if errors.Is(err, gorm.ErrDuplicatedKey) {
					return errOAuthUsernameCollision
				}
				return fmt.Errorf("创建第三方账号失败: %w", err)
			}
			identity := &account.Identity{
				AccountID:      candidate.ID,
				Provider:       provider,
				ProviderUserID: external.Subject,
			}
			if err := txIdentities.Create(ctx, identity); err != nil {
				if errors.Is(err, gorm.ErrDuplicatedKey) {
					return errOAuthIdentityRace
				}
				return fmt.Errorf("绑定第三方身份失败: %w", err)
			}
			result = candidate
			return nil
		})
		if err == nil {
			return result, nil
		}
		if errors.Is(err, errOAuthIdentityRace) {
			acc, lookupErr := s.findOAuthAccount(ctx, provider, external.Subject)
			if lookupErr != nil {
				return nil, fmt.Errorf("查询并发绑定的第三方身份失败: %w", lookupErr)
			}
			return acc, nil
		}
		if !errors.Is(err, errOAuthUsernameCollision) {
			return nil, err
		}
	}
	return nil, errors.New("生成第三方账号用户名失败: 冲突重试次数已用尽")
}

func (s *Service) findOAuthAccount(ctx context.Context, provider pkgauth.AuthMethod, subject string) (*account.UserAccount, error) {
	identity, err := s.identities.FindByProviderSubject(ctx, provider, subject)
	if err != nil {
		return nil, err
	}
	return s.accounts.FindByID(ctx, identity.AccountID)
}

func normalizeOAuthNickname(external *oauthpkg.ExternalIdentity) string {
	nickname := strings.Join(strings.Fields(external.DisplayName), " ")
	if nickname == "" {
		nickname = strings.Join(strings.Fields(external.FallbackName), " ")
	}
	if nickname == "" {
		nickname = oauthDefaultNickname
	}
	runes := []rune(nickname)
	if len(runes) > account.NicknameMaxLen {
		nickname = string(runes[:account.NicknameMaxLen])
	}
	return nickname
}

func generateOAuthUsername() (string, error) {
	const alphabetLen = len(oauthUsernameAlphabet)
	const unbiasedLimit = 256 - (256 % alphabetLen)

	suffix := make([]byte, 0, oauthUsernameRandomLen)
	buf := make([]byte, oauthUsernameRandomLen)
	for len(suffix) < oauthUsernameRandomLen {
		if _, err := rand.Read(buf); err != nil {
			return "", errors.New("生成第三方账号用户名失败")
		}
		for _, b := range buf {
			if int(b) >= unbiasedLimit {
				continue
			}
			suffix = append(suffix, oauthUsernameAlphabet[int(b)%alphabetLen])
			if len(suffix) == oauthUsernameRandomLen {
				break
			}
		}
	}
	username := oauthUsernamePrefix + string(suffix)
	if utf8.RuneCountInString(username) > account.UsernameMaxLen {
		return "", errors.New("生成的第三方账号用户名超出长度限制")
	}
	return username, nil
}
