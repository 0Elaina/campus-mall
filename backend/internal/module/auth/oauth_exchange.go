package auth

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// ExchangeOAuthCode 在来源确认后消费一次性待确认凭证，事务内完成建档或复查既有绑定并签发会话。
func (s *Service) ExchangeOAuthCode(ctx context.Context, rawCode string) (*Result, error) {
	if s.oauth == nil || s.oauth.Flows == nil {
		return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
	}
	pending, ok := s.oauth.Flows.ConsumePendingCode(strings.TrimSpace(rawCode))
	if !ok || pending.Intent != OAuthIntentLogin {
		return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
	}

	nickname := normalizeOAuthNickname(&pending.Identity)
	for attempt := 0; attempt < maxOAuthUsernameAttempts; attempt++ {
		username, err := generateOAuthUsername()
		if err != nil {
			return nil, err
		}
		var result *Result
		err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
			issued, err := s.issueOAuthLoginTx(ctx, tx, pending, username, nickname)
			if err != nil {
				return err
			}
			result = issued
			return nil
		})
		if err == nil {
			return result, nil
		}
		if !errors.Is(err, errOAuthUsernameCollision) {
			return nil, err
		}
	}
	return nil, errors.New("生成第三方账号用户名失败: 冲突重试次数已用尽")
}

func (s *Service) issueOAuthLoginTx(ctx context.Context, tx *gorm.DB, pending oauthPending, username, nickname string) (*Result, error) {
	txAccounts := s.accounts.WithTx(tx)
	txIdentities := s.identities.WithTx(tx)
	identity, err := txIdentities.FindByProviderSubject(ctx, pending.Provider, pending.Identity.Subject)

	var acc *account.UserAccount
	switch {
	case err == nil:
		if pending.BoundAccountID > 0 && identity.AccountID != pending.BoundAccountID {
			return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
		}
		acc, err = txAccounts.FindByID(ctx, identity.AccountID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
			}
			return nil, fmt.Errorf("查询第三方登录账号失败: %w", err)
		}
	case errors.Is(err, gorm.ErrRecordNotFound):
		if pending.BoundAccountID > 0 {
			return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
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
		if err := txAccounts.Create(ctx, candidate); err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return nil, errOAuthUsernameCollision
			}
			return nil, fmt.Errorf("创建第三方账号失败: %w", err)
		}
		newIdentity := &account.Identity{
			AccountID:      candidate.ID,
			Provider:       pending.Provider,
			ProviderUserID: pending.Identity.Subject,
		}
		if err := txIdentities.Create(ctx, newIdentity); err != nil {
			return nil, fmt.Errorf("绑定第三方身份失败: %w", err)
		}
		acc = candidate
	default:
		return nil, fmt.Errorf("查询第三方身份失败: %w", err)
	}

	if acc.AccountType != pkgauth.AccountTypeUser {
		return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
	}
	if !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}
	return s.issueSessionWithAuthMethods(ctx, tx, acc)
}
