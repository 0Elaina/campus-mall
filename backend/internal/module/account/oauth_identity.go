package account

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// OAuthProviderAvailability 提供当前已启用的第三方登录提供方，用于区分已绑定与当前可用登录方式。
type OAuthProviderAvailability interface {
	Enabled() []pkgauth.AuthMethod
}

// BindOAuthIdentity 将已验证的第三方身份绑定到当前启用账号；同一身份已属于本账号时幂等成功。
func (s *Service) BindOAuthIdentity(ctx context.Context, accountID int64, provider pkgauth.AuthMethod, subject string) error {
	if !pkgauth.IsOAuthProvider(provider) {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{Field: "provider", Message: "不支持的第三方登录方式"})
	}
	if subject == "" {
		return errors.New("第三方身份标识不能为空")
	}

	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		if _, err := loadActiveAccountFromRepo(ctx, txRepo, accountID); err != nil {
			return err
		}
		txIdentities := s.identities.WithTx(tx)

		existing, err := txIdentities.FindByProviderSubject(ctx, provider, subject)
		if err == nil {
			if existing.AccountID == accountID {
				return nil
			}
			return bizerr.New(OAUTH_IDENTITY_ALREADY_BOUND)
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("查询第三方身份失败: %w", err)
		}

		current, err := txIdentities.FindByAccountAndProvider(ctx, accountID, provider)
		if err == nil {
			if current.ProviderUserID == subject {
				return nil
			}
			return bizerr.New(OAUTH_PROVIDER_ALREADY_BOUND)
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("查询账号绑定失败: %w", err)
		}

		identity := &Identity{
			AccountID:      accountID,
			Provider:       provider,
			ProviderUserID: subject,
		}
		if err := txIdentities.Create(ctx, identity); err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(OAUTH_IDENTITY_ALREADY_BOUND)
			}
			return fmt.Errorf("绑定第三方身份失败: %w", err)
		}
		return nil
	})
}

// UnbindOAuthIdentity 解除当前账号的第三方绑定；必须至少保留一种可用登录方式。
func (s *Service) UnbindOAuthIdentity(ctx context.Context, accountID int64, provider pkgauth.AuthMethod) error {
	if !pkgauth.IsOAuthProvider(provider) {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{Field: "provider", Message: "不支持的第三方登录方式"})
	}

	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		acc, err := loadActiveAccountFromRepo(ctx, txRepo, accountID)
		if err != nil {
			return err
		}
		txIdentities := s.identities.WithTx(tx)
		identities, err := txIdentities.ListByAccountID(ctx, accountID)
		if err != nil {
			return fmt.Errorf("查询账号绑定失败: %w", err)
		}

		bound := false
		targetEnabled := s.isOAuthProviderEnabled(provider)
		remaining := acc.HasPassword()
		for _, identity := range identities {
			if identity.Provider == provider {
				bound = true
				continue
			}
			if s.isOAuthProviderEnabled(identity.Provider) {
				remaining = true
			}
		}
		if !bound {
			return nil
		}
		if targetEnabled && !remaining {
			return bizerr.New(LAST_AUTH_METHOD)
		}
		if _, err := txIdentities.DeleteByAccountAndProvider(ctx, accountID, provider); err != nil {
			return fmt.Errorf("解除第三方绑定失败: %w", err)
		}
		return nil
	})
}

func (s *Service) isOAuthProviderEnabled(provider pkgauth.AuthMethod) bool {
	if s.oauth == nil {
		return false
	}
	return slices.Contains(s.oauth.Enabled(), provider)
}
