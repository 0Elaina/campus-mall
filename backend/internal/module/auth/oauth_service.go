package auth

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"

	"golang.org/x/oauth2"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
)

// OAuthProviderRegistry 提供已启用的第三方登录提供方。
type OAuthProviderRegistry interface {
	Enabled() []pkgauth.AuthMethod
	Provider(method pkgauth.AuthMethod) (oauthpkg.Provider, bool)
}

// OAuthIdentityManager 负责账号模块的第三方身份绑定与解绑规则。
type OAuthIdentityManager interface {
	BindOAuthIdentity(ctx context.Context, accountID int64, provider pkgauth.AuthMethod, subject string) error
	UnbindOAuthIdentity(ctx context.Context, accountID int64, provider pkgauth.AuthMethod) error
}

// OAuthDependencies 聚合认证模块执行 OAuth 流程所需的配置与协作者。
type OAuthDependencies struct {
	Config     oauthpkg.Config
	Providers  OAuthProviderRegistry
	Flows      *OAuthFlowStore
	Identities OAuthIdentityManager
}

// OAuthCallbackResult 描述回调处理结果，供 HTTP 层拼装浏览器回跳地址。
type OAuthCallbackResult struct {
	Intent       OAuthIntent
	Provider     pkgauth.AuthMethod
	State        string
	ReturnTo     string
	ExchangeCode string
}

// OAuthAuthorization 是发起第三方授权后返回给前端的地址与浏览器来源校验状态。
type OAuthAuthorization struct {
	URL   string
	State string
}

// EnabledOAuthProviders 返回当前启用的第三方登录提供方。
func (s *Service) EnabledOAuthProviders() []pkgauth.AuthMethod {
	if s.oauth == nil || s.oauth.Providers == nil {
		return []pkgauth.AuthMethod{}
	}
	return s.oauth.Providers.Enabled()
}

// OAuthWebBaseURL 返回回调完成后跳转的 Web 基址。
func (s *Service) OAuthWebBaseURL() string {
	if s.oauth == nil {
		return oauthpkg.DefaultWebBaseURL
	}
	return oauthpkg.NormalizeBaseURL(s.oauth.Config.WebBaseURL)
}

// StartOAuthLogin 创建一次性授权状态并返回第三方授权地址。
func (s *Service) StartOAuthLogin(ctx context.Context, providerRaw, returnTo string) (OAuthAuthorization, error) {
	method, provider, err := s.enabledOAuthProvider(providerRaw)
	if err != nil {
		return OAuthAuthorization{}, err
	}
	target, err := sanitizeOAuthReturnTo(returnTo)
	if err != nil {
		return OAuthAuthorization{}, err
	}
	return s.createAuthorizationURL(method, provider, OAuthIntentLogin, 0, target)
}

func (s *Service) createAuthorizationURL(method pkgauth.AuthMethod, provider oauthpkg.Provider, intent OAuthIntent, accountID int64, returnTo string) (OAuthAuthorization, error) {
	verifier := oauth2.GenerateVerifier()
	state, err := s.oauth.Flows.CreateState(method, verifier, intent, accountID, returnTo)
	if err != nil {
		if errors.Is(err, ErrOAuthFlowBusy) {
			return OAuthAuthorization{}, bizerr.New(OAUTH_FLOW_BUSY)
		}
		return OAuthAuthorization{}, err
	}
	return OAuthAuthorization{URL: provider.AuthorizationURL(state, verifier), State: state}, nil
}

// CompleteOAuthCallback 校验并消费授权状态，完成登录建档或账号绑定。
func (s *Service) CompleteOAuthCallback(ctx context.Context, providerRaw, stateRaw, code, providerErr string) (OAuthCallbackResult, error) {
	result := OAuthCallbackResult{}
	if method, ok := pkgauth.ParseOAuthProvider(providerRaw); ok {
		result.Provider = method
	}
	method, provider, err := s.enabledOAuthProvider(providerRaw)
	if err != nil {
		return result, err
	}
	state, ok := s.oauth.Flows.ConsumeState(stateRaw)
	if !ok || state.Provider != method {
		return result, bizerr.New(OAUTH_STATE_INVALID)
	}
	result.Intent = state.Intent
	result.State = stateRaw
	result.ReturnTo = state.ReturnTo

	if providerErr != "" {
		if providerErr == "access_denied" {
			return result, bizerr.New(OAUTH_PROVIDER_DENIED)
		}
		return result, bizerr.New(OAUTH_PROVIDER_ERROR)
	}
	if strings.TrimSpace(code) == "" {
		return result, bizerr.New(OAUTH_PROVIDER_ERROR)
	}
	external, err := provider.Exchange(ctx, code, state.Verifier)
	if err != nil {
		slog.WarnContext(ctx, "第三方 OAuth 授权码交换失败", "provider", method, "error", err)
		return result, bizerr.Wrap(OAUTH_PROVIDER_ERROR, err)
	}

	switch state.Intent {
	case OAuthIntentLogin:
		acc, err := s.findOrCreateOAuthAccount(ctx, method, external)
		if err != nil {
			return result, err
		}
		if !acc.IsActive() {
			return result, bizerr.New(account.ACCOUNT_DISABLED)
		}
		exchangeCode, err := s.oauth.Flows.CreateExchangeCode(acc.ID)
		if err != nil {
			if errors.Is(err, ErrOAuthFlowBusy) {
				return result, bizerr.New(OAUTH_FLOW_BUSY)
			}
			return result, err
		}
		result.ExchangeCode = exchangeCode
		return result, nil
	case OAuthIntentBind:
		if err := s.oauth.Identities.BindOAuthIdentity(ctx, state.AccountID, method, external.Subject); err != nil {
			return result, err
		}
		return result, nil
	default:
		return result, bizerr.New(OAUTH_STATE_INVALID)
	}
}

// ExchangeOAuthCode 消费一次性交换码，为对应启用账号签发新会话与双令牌。
func (s *Service) ExchangeOAuthCode(ctx context.Context, rawCode string) (*Result, error) {
	if s.oauth == nil || s.oauth.Flows == nil {
		return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
	}
	accountID, ok := s.oauth.Flows.ConsumeExchangeCode(strings.TrimSpace(rawCode))
	if !ok {
		return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
	}
	acc, err := s.accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(OAUTH_EXCHANGE_CODE_INVALID)
		}
		return nil, fmt.Errorf("查询第三方登录账号失败: %w", err)
	}
	if !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}

	var result *Result
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		identities, err := s.identities.WithTx(tx).ListByAccountID(ctx, acc.ID)
		if err != nil {
			return fmt.Errorf("查询账号登录方式失败: %w", err)
		}
		issued, err := s.issueSession(ctx, s.sessions.WithTx(tx), acc)
		if err != nil {
			return err
		}
		issued.AuthMethods = account.ResolveAuthMethods(acc, identities)
		result = issued
		return nil
	})
	if err != nil {
		return nil, err
	}
	return result, nil
}

func (s *Service) enabledOAuthProvider(providerRaw string) (pkgauth.AuthMethod, oauthpkg.Provider, error) {
	method, ok := pkgauth.ParseOAuthProvider(providerRaw)
	if !ok || s.oauth == nil || s.oauth.Providers == nil || s.oauth.Flows == nil {
		return "", nil, bizerr.New(OAUTH_PROVIDER_DISABLED)
	}
	provider, ok := s.oauth.Providers.Provider(method)
	if !ok {
		return "", nil, bizerr.New(OAUTH_PROVIDER_DISABLED)
	}
	return method, provider, nil
}
