package oauth

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

const (
	DefaultWebBaseURL      = "http://localhost:5173"
	DefaultCallbackBaseURL = "http://localhost:8080"
	DefaultStateTTL        = 10 * time.Minute
	DefaultExchangeTTL     = 60 * time.Second
)

// ProviderConfig 描述单个 OAuth 提供方的启用状态与客户端凭据。
type ProviderConfig struct {
	Enabled      bool   `mapstructure:"enabled"`
	ClientID     string `mapstructure:"client_id"`
	ClientSecret string `mapstructure:"client_secret"`
}

// Config 描述 C 端第三方登录的整体接入配置。
type Config struct {
	WebBaseURL      string         `mapstructure:"web_base_url"`
	CallbackBaseURL string         `mapstructure:"callback_base_url"`
	StateTTL        time.Duration  `mapstructure:"state_ttl"`
	ExchangeTTL     time.Duration  `mapstructure:"exchange_ttl"`
	GitHub          ProviderConfig `mapstructure:"github"`
	Google          ProviderConfig `mapstructure:"google"`
}

// ProviderConfigFor 返回指定提供方的配置。
func (c Config) ProviderConfigFor(method pkgauth.AuthMethod) ProviderConfig {
	switch method {
	case pkgauth.AuthMethodGitHub:
		return c.GitHub
	case pkgauth.AuthMethodGoogle:
		return c.Google
	default:
		return ProviderConfig{}
	}
}

// EnabledProviders 按固定顺序返回已启用的第三方提供方。
func (c Config) EnabledProviders() []pkgauth.AuthMethod {
	enabled := make([]pkgauth.AuthMethod, 0, 2)
	for _, method := range pkgauth.OrderedAuthMethods() {
		if !pkgauth.IsOAuthProvider(method) {
			continue
		}
		if c.ProviderConfigFor(method).Enabled {
			enabled = append(enabled, method)
		}
	}
	return enabled
}

// NormalizeBaseURL 去除基址首尾空白与末尾斜杠。
func NormalizeBaseURL(raw string) string {
	return strings.TrimRight(strings.TrimSpace(raw), "/")
}

// CallbackURL 构造指定提供方在服务端登记的回调地址。
func (c Config) CallbackURL(method pkgauth.AuthMethod) string {
	return NormalizeBaseURL(c.CallbackBaseURL) + "/api/v1/auth/oauth/" + string(method) + "/callback"
}

// Validate 校验已启用提供方的凭据与回调基址配置。
func (c Config) Validate() error {
	if c.StateTTL <= 0 || c.ExchangeTTL <= 0 {
		return errors.New("oauth.state_ttl 和 oauth.exchange_ttl 必须大于 0")
	}
	if err := validateBaseURL("oauth.web_base_url", c.WebBaseURL); err != nil {
		return err
	}
	if err := validateBaseURL("oauth.callback_base_url", c.CallbackBaseURL); err != nil {
		return err
	}
	for _, method := range c.EnabledProviders() {
		prefix := "oauth." + string(method)
		cfg := c.ProviderConfigFor(method)
		if strings.TrimSpace(cfg.ClientID) == "" || strings.TrimSpace(cfg.ClientSecret) == "" {
			return fmt.Errorf("%s 已启用, client_id 和 client_secret 不能为空", prefix)
		}
	}
	return nil
}

func validateBaseURL(field, raw string) error {
	value := NormalizeBaseURL(raw)
	if value == "" {
		return fmt.Errorf("%s 不能为空", field)
	}
	parsed, err := url.Parse(value)
	if err != nil || parsed.Host == "" || (parsed.Scheme != "http" && parsed.Scheme != "https") {
		return fmt.Errorf("%s 必须是有效的 http 或 https 地址", field)
	}
	if parsed.RawQuery != "" || parsed.Fragment != "" {
		return fmt.Errorf("%s 不能包含查询参数或片段", field)
	}
	return nil
}
