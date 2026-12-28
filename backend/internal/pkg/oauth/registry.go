package oauth

import (
	"fmt"
	"net/http"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// Registry 持有已启用的 OAuth 提供方实例，供认证模块按提供方取用。
type Registry struct {
	providers map[pkgauth.AuthMethod]Provider
	enabled   []pkgauth.AuthMethod
}

// NewRegistry 根据已校验的配置构建提供方注册表，未启用的提供方不创建实例。
func NewRegistry(cfg Config) (*Registry, error) {
	if err := cfg.Validate(); err != nil {
		return nil, fmt.Errorf("OAuth 配置无效: %w", err)
	}
	client := &http.Client{Timeout: httpTimeout}
	registry := &Registry{
		providers: make(map[pkgauth.AuthMethod]Provider, 2),
		enabled:   cfg.EnabledProviders(),
	}
	for _, method := range registry.enabled {
		providerCfg := cfg.ProviderConfigFor(method)
		redirectURL := cfg.CallbackURL(method)
		switch method {
		case pkgauth.AuthMethodGitHub:
			registry.providers[method] = newGitHubProvider(providerCfg, redirectURL, client)
		case pkgauth.AuthMethodGoogle:
			registry.providers[method] = newGoogleProvider(providerCfg, redirectURL, client)
		}
	}
	return registry, nil
}

// Enabled 返回已启用的提供方名称，顺序固定为 GitHub、Google。
func (r *Registry) Enabled() []pkgauth.AuthMethod {
	if r == nil {
		return []pkgauth.AuthMethod{}
	}
	result := make([]pkgauth.AuthMethod, len(r.enabled))
	copy(result, r.enabled)
	return result
}

// Provider 返回指定提供方的已启用实例。
func (r *Registry) Provider(method pkgauth.AuthMethod) (Provider, bool) {
	if r == nil {
		return nil, false
	}
	provider, ok := r.providers[method]
	return provider, ok
}
