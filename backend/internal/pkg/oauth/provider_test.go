package oauth

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"golang.org/x/oauth2"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

func TestGitHubProviderAuthorizationAndExchange(t *testing.T) {
	verifier := oauth2.GenerateVerifier()
	expectedChallenge := oauth2.S256ChallengeFromVerifier(verifier)
	var tokenRequests int

	mux := http.NewServeMux()
	mux.HandleFunc("/token", func(w http.ResponseWriter, r *http.Request) {
		tokenRequests++
		if err := r.ParseForm(); err != nil {
			t.Errorf("解析令牌请求失败: %v", err)
		}
		if r.Form.Get("grant_type") != "authorization_code" || r.Form.Get("code") != "auth-code" {
			t.Errorf("令牌请求参数不符: %v", r.Form)
		}
		if r.Form.Get("code_verifier") != verifier {
			t.Errorf("code_verifier 与发起授权时不一致")
		}
		if r.Form.Get("client_id") != "client-id" || r.Form.Get("client_secret") != "client-secret" {
			t.Errorf("客户端凭据未正确传递")
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"access_token": "provider-access-token",
			"token_type":   "Bearer",
			"expires_in":   3600,
		})
	})
	mux.HandleFunc("/user", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer provider-access-token" {
			t.Errorf("用户信息请求未携带外部访问令牌")
		}
		if r.Header.Get("User-Agent") == "" {
			t.Errorf("用户信息请求缺少 User-Agent")
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id":10001,"login":"octo","name":"张三"}`))
	})
	server := httptest.NewServer(mux)
	defer server.Close()

	endpoint := oauth2.Endpoint{
		AuthURL:   server.URL + "/authorize",
		TokenURL:  server.URL + "/token",
		AuthStyle: oauth2.AuthStyleInParams,
	}
	provider := newProvider(
		pkgauth.AuthMethodGitHub,
		ProviderConfig{Enabled: true, ClientID: "client-id", ClientSecret: "client-secret"},
		"http://localhost:8080/api/v1/auth/oauth/github/callback",
		endpoint,
		githubScopes,
		server.URL+"/user",
		decodeGitHub,
		server.Client(),
	)

	authorizeURL, err := url.Parse(provider.AuthorizationURL("state-token", verifier))
	if err != nil {
		t.Fatalf("解析授权地址失败: %v", err)
	}
	query := authorizeURL.Query()
	if query.Get("state") != "state-token" || query.Get("client_id") != "client-id" {
		t.Fatalf("授权地址参数不符: %v", query)
	}
	if query.Get("code_challenge") != expectedChallenge || query.Get("code_challenge_method") != "S256" {
		t.Fatalf("授权地址未使用 S256 PKCE: %v", query)
	}
	if query.Get("redirect_uri") != "http://localhost:8080/api/v1/auth/oauth/github/callback" {
		t.Fatalf("授权地址回调参数不符: %v", query)
	}
	if !strings.Contains(query.Get("scope"), "read:user") || strings.Contains(query.Get("scope"), "user:email") {
		t.Fatalf("GitHub scope 应仅包含 read:user: %q", query.Get("scope"))
	}

	identity, err := provider.Exchange(context.Background(), "auth-code", verifier)
	if err != nil {
		t.Fatalf("交换授权码失败: %v", err)
	}
	if tokenRequests != 1 {
		t.Fatalf("令牌接口调用次数不符: %d", tokenRequests)
	}
	if identity.Subject != "10001" || identity.DisplayName != "张三" || identity.FallbackName != "octo" {
		t.Fatalf("GitHub 外部身份解析不符: %+v", identity)
	}
}

func TestDecodeGoogleAndMissingSubject(t *testing.T) {
	identity, err := decodeGoogle([]byte(`{"sub":"1234567890","name":"Google 用户","email":"hidden@example.com"}`))
	if err != nil {
		t.Fatalf("解析 Google 用户信息失败: %v", err)
	}
	if identity.Subject != "1234567890" || identity.DisplayName != "Google 用户" {
		t.Fatalf("Google 外部身份解析不符: %+v", identity)
	}
	if _, err := decodeGoogle([]byte(`{"name":"无标识"}`)); err == nil {
		t.Fatal("缺少 sub 的 Google 用户信息应解析失败")
	}
	if _, err := decodeGitHub([]byte(`{"id":0,"login":"octo"}`)); err == nil {
		t.Fatal("无效 GitHub 用户 ID 应解析失败")
	}
}

func TestRegistryOnlyExposesEnabledProviders(t *testing.T) {
	cfg := Config{
		WebBaseURL:      DefaultWebBaseURL,
		CallbackBaseURL: DefaultCallbackBaseURL,
		StateTTL:        DefaultStateTTL,
		ExchangeTTL:     DefaultExchangeTTL,
		GitHub:          ProviderConfig{Enabled: true, ClientID: "id", ClientSecret: "secret"},
		Google:          ProviderConfig{Enabled: false, ClientID: "", ClientSecret: ""},
	}
	registry, err := NewRegistry(cfg)
	if err != nil {
		t.Fatalf("构建 OAuth 注册表失败: %v", err)
	}
	enabled := registry.Enabled()
	if len(enabled) != 1 || enabled[0] != pkgauth.AuthMethodGitHub {
		t.Fatalf("启用提供方列表不符: %v", enabled)
	}
	if _, ok := registry.Provider(pkgauth.AuthMethodGoogle); ok {
		t.Fatal("未启用的 Google 提供方不应可用")
	}
	if provider, ok := registry.Provider(pkgauth.AuthMethodGitHub); !ok || provider.Method() != pkgauth.AuthMethodGitHub {
		t.Fatal("已启用的 GitHub 提供方应可取得")
	}

	cfg.GitHub.ClientSecret = ""
	if _, err := NewRegistry(cfg); err == nil {
		t.Fatal("缺少 client_secret 的启用配置应校验失败")
	}
}
