package oauth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/endpoints"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

const (
	httpTimeout       = 10 * time.Second
	maxUserInfoBytes  = 256 * 1024
	githubUserInfoURL = "https://api.github.com/user"
	googleUserInfoURL = "https://openidconnect.googleapis.com/v1/userinfo"
)

// ExternalIdentity 是提供方确认的最小身份资料，不包含邮箱、头像或外部令牌。
type ExternalIdentity struct {
	Subject      string
	DisplayName  string
	FallbackName string
}

// Provider 封装单个 OAuth 提供方的授权地址生成与授权码交换。
type Provider interface {
	Method() pkgauth.AuthMethod
	AuthorizationURL(state, verifier string) string
	Exchange(ctx context.Context, code, verifier string) (*ExternalIdentity, error)
}

type provider struct {
	method      pkgauth.AuthMethod
	oauth       oauth2.Config
	userInfoURL string
	httpClient  *http.Client
	decode      func([]byte) (ExternalIdentity, error)
}

func newProvider(
	method pkgauth.AuthMethod,
	cfg ProviderConfig,
	redirectURL string,
	endpoint oauth2.Endpoint,
	scopes []string,
	userInfoURL string,
	decode func([]byte) (ExternalIdentity, error),
	httpClient *http.Client,
) Provider {
	return &provider{
		method: method,
		oauth: oauth2.Config{
			ClientID:     strings.TrimSpace(cfg.ClientID),
			ClientSecret: strings.TrimSpace(cfg.ClientSecret),
			RedirectURL:  redirectURL,
			Endpoint:     endpoint,
			Scopes:       scopes,
		},
		userInfoURL: userInfoURL,
		httpClient:  httpClient,
		decode:      decode,
	}
}

func (p *provider) Method() pkgauth.AuthMethod {
	return p.method
}

func (p *provider) AuthorizationURL(state, verifier string) string {
	return p.oauth.AuthCodeURL(state, oauth2.S256ChallengeOption(verifier))
}

func (p *provider) Exchange(ctx context.Context, code, verifier string) (*ExternalIdentity, error) {
	tokenCtx := context.WithValue(ctx, oauth2.HTTPClient, p.httpClient)
	token, err := p.oauth.Exchange(tokenCtx, code, oauth2.VerifierOption(verifier))
	if err != nil {
		return nil, fmt.Errorf("交换 %s 授权码失败: %w", p.method, err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.userInfoURL, nil)
	if err != nil {
		return nil, fmt.Errorf("构造 %s 用户信息请求失败: %w", p.method, err)
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "campus-mall")
	token.SetAuthHeader(req)

	resp, err := p.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("请求 %s 用户信息失败: %w", p.method, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("%s 用户信息接口返回状态码 %d", p.method, resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxUserInfoBytes+1))
	if err != nil {
		return nil, fmt.Errorf("读取 %s 用户信息失败: %w", p.method, err)
	}
	if len(body) > maxUserInfoBytes {
		return nil, fmt.Errorf("%s 用户信息响应超出大小限制", p.method)
	}

	identity, err := p.decode(body)
	if err != nil {
		return nil, fmt.Errorf("解析 %s 用户信息失败: %w", p.method, err)
	}
	if identity.Subject == "" {
		return nil, fmt.Errorf("%s 用户信息缺少不可变身份标识", p.method)
	}
	return &identity, nil
}

func decodeGitHub(body []byte) (ExternalIdentity, error) {
	var payload struct {
		ID    int64  `json:"id"`
		Login string `json:"login"`
		Name  string `json:"name"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ExternalIdentity{}, err
	}
	if payload.ID <= 0 {
		return ExternalIdentity{}, errors.New("GitHub 用户 ID 无效")
	}
	return ExternalIdentity{
		Subject:      strconv.FormatInt(payload.ID, 10),
		DisplayName:  payload.Name,
		FallbackName: payload.Login,
	}, nil
}

func decodeGoogle(body []byte) (ExternalIdentity, error) {
	var payload struct {
		Subject string `json:"sub"`
		Name    string `json:"name"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ExternalIdentity{}, err
	}
	subject := strings.TrimSpace(payload.Subject)
	if subject == "" {
		return ExternalIdentity{}, errors.New("Google 用户标识 sub 为空")
	}
	return ExternalIdentity{
		Subject:     subject,
		DisplayName: payload.Name,
	}, nil
}

var (
	githubScopes = []string{"read:user"}
	googleScopes = []string{"openid", "profile"}
)

func newGitHubProvider(cfg ProviderConfig, redirectURL string, client *http.Client) Provider {
	return newProvider(
		pkgauth.AuthMethodGitHub,
		cfg,
		redirectURL,
		endpoints.GitHub,
		githubScopes,
		githubUserInfoURL,
		decodeGitHub,
		client,
	)
}

func newGoogleProvider(cfg ProviderConfig, redirectURL string, client *http.Client) Provider {
	return newProvider(
		pkgauth.AuthMethodGoogle,
		cfg,
		redirectURL,
		endpoints.Google,
		googleScopes,
		googleUserInfoURL,
		decodeGoogle,
		client,
	)
}
