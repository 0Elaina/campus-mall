package auth

import (
	"context"
	"errors"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// StartOAuthBind 为已登录的 C 端账号创建绑定用授权状态并返回第三方授权地址。
func (s *Service) StartOAuthBind(ctx context.Context, accountID int64, providerRaw string) (OAuthAuthorization, error) {
	method, provider, err := s.enabledOAuthProvider(providerRaw)
	if err != nil {
		return OAuthAuthorization{}, err
	}
	acc, err := s.CurrentAccount(ctx, accountID)
	if err != nil {
		return OAuthAuthorization{}, err
	}
	if acc.AccountType != pkgauth.AccountTypeUser {
		return OAuthAuthorization{}, bizerr.New(apicode.FORBIDDEN)
	}
	return s.createAuthorizationURL(method, provider, OAuthIntentBind, accountID, "")
}

// UnbindOAuth 解除当前账号指定提供方的绑定，提供方停用后仍允许清理既有绑定。
func (s *Service) UnbindOAuth(ctx context.Context, accountID int64, providerRaw string) error {
	method, ok := pkgauth.ParseOAuthProvider(providerRaw)
	if !ok {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{Field: "provider", Message: "不支持的第三方登录方式"})
	}
	if s.oauth == nil || s.oauth.Identities == nil {
		return errors.New("第三方身份管理未初始化")
	}
	return s.oauth.Identities.UnbindOAuthIdentity(ctx, accountID, method)
}
