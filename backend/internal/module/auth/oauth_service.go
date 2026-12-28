package auth

import (
	"context"
	"fmt"
	"log/slog"
	"strings"

	"golang.org/x/oauth2"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
)

// OAuthProviderRegistry 提供已启用的第三方登录提供方。
type OAuthProviderRegistry interface {
	Enabled() []pkgauth.AuthMethod
	Provider(method pkgauth.AuthMethod) (oauthpkg.Provider, bool)
}

// OAuthDependencies 聚合认证模块执行 OAuth 流程所需的配置与协作者。
type OAuthDependencies struct {
	Config    oauthpkg.Config
	Providers OAuthProviderRegistry
	Flows     *OAuthFlowStore
}

// OAuthCallbackResult 描述回调处理结果，供 HTTP 层拼装浏览器回跳地址。
type OAuthCallbackResult struct {
	Intent   OAuthIntent
	Provider pkgauth.AuthMethod
	State    string
	ReturnTo string
	Code     string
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

	if state.Intent != OAuthIntentLogin && state.Intent != OAuthIntentBind {
		return result, bizerr.New(OAUTH_STATE_INVALID)
	}

	var initiatedByAccountID int64
	var boundIdentityID int64
	if state.Intent == OAuthIntentBind {
		initiatedByAccountID = state.AccountID
	} else {
		boundIdentityID, err = s.findBoundOAuthIdentityID(ctx, method, external.Subject)
		if err != nil {
			return result, fmt.Errorf("查询第三方身份绑定失败: %w", err)
		}
	}
	pendingCode, err := s.oauth.Flows.CreatePendingCode(
		method,
		*external,
		state.Intent,
		initiatedByAccountID,
		boundIdentityID,
		state.ReturnTo,
	)
	if err != nil {
		return result, err
	}
	result.Code = pendingCode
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
