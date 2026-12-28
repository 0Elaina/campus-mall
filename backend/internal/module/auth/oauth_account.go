package auth

import (
	"context"
	"crypto/rand"
	"errors"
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

var errOAuthUsernameCollision = errors.New("第三方账号用户名冲突")

// findBoundOAuthAccountID 只读查询第三方身份已绑定的本地账号 ID，未绑定时返回 0。
func (s *Service) findBoundOAuthAccountID(ctx context.Context, provider pkgauth.AuthMethod, subject string) (int64, error) {
	identity, err := s.identities.FindByProviderSubject(ctx, provider, subject)
	if err == nil {
		return identity.AccountID, nil
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, nil
	}
	return 0, err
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
