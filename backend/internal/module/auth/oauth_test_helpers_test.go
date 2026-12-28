package auth

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/database"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
	"github.com/0Elaina/campus-mall/backend/migrations"
)

const testTokenSecret = "0123456789abcdef0123456789abcdef"

type fakeProvider struct {
	method        pkgauth.AuthMethod
	identity      oauthpkg.ExternalIdentity
	exchangeErr   error
	lastState     string
	lastVerifier  string
	lastCode      string
	exchangeCalls int
}

func (p *fakeProvider) Method() pkgauth.AuthMethod {
	return p.method
}

func (p *fakeProvider) AuthorizationURL(state, verifier string) string {
	p.lastState = state
	p.lastVerifier = verifier
	return "https://provider.test/authorize?state=" + state
}

func (p *fakeProvider) Exchange(_ context.Context, code, verifier string) (*oauthpkg.ExternalIdentity, error) {
	p.exchangeCalls++
	p.lastCode = code
	if verifier != p.lastVerifier {
		return nil, errors.New("PKCE verifier 不匹配")
	}
	if p.exchangeErr != nil {
		return nil, p.exchangeErr
	}
	identity := p.identity
	return &identity, nil
}

type fakeRegistry struct {
	providers map[pkgauth.AuthMethod]*fakeProvider
	enabled   []pkgauth.AuthMethod
}

func (r *fakeRegistry) Enabled() []pkgauth.AuthMethod {
	return append([]pkgauth.AuthMethod(nil), r.enabled...)
}

func (r *fakeRegistry) Provider(method pkgauth.AuthMethod) (oauthpkg.Provider, bool) {
	provider, ok := r.providers[method]
	if !ok {
		return nil, false
	}
	for _, enabled := range r.enabled {
		if enabled == method {
			return provider, true
		}
	}
	return nil, false
}

type authTestEnv struct {
	t          *testing.T
	db         *gorm.DB
	svc        *Service
	accounts   *account.Repo
	identities *account.IdentityRepo
	accountSvc *account.Service
	flows      *OAuthFlowStore
	github     *fakeProvider
	google     *fakeProvider
	registry   *fakeRegistry
}

func newAuthTestEnv(t *testing.T) *authTestEnv {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "campus-mall-test.db")
	db, closeDB, err := database.Open(config.DatabaseConfig{Path: dbPath})
	if err != nil {
		t.Fatalf("打开测试数据库失败: %v", err)
	}
	t.Cleanup(func() {
		if err := closeDB(); err != nil {
			t.Errorf("关闭测试数据库失败: %v", err)
		}
	})
	if err := database.Migrate(db, migrations.FS, "sql"); err != nil {
		t.Fatalf("执行测试迁移失败: %v", err)
	}

	tokens, err := pkgauth.NewTokenManager(pkgauth.TokenConfig{
		Secret:     testTokenSecret,
		Issuer:     "campus-mall",
		AccessTTL:  30 * time.Minute,
		RefreshTTL: 24 * time.Hour,
	})
	if err != nil {
		t.Fatalf("初始化测试令牌管理器失败: %v", err)
	}
	accounts := account.NewRepo(db)
	identities := account.NewIdentityRepo(db)
	sessions := NewSessionRepo(db)
	github := &fakeProvider{
		method:   pkgauth.AuthMethodGitHub,
		identity: oauthpkg.ExternalIdentity{Subject: "10001", DisplayName: "  张三 \n 同学 ", FallbackName: "octo"},
	}
	google := &fakeProvider{
		method:   pkgauth.AuthMethodGoogle,
		identity: oauthpkg.ExternalIdentity{Subject: "google-sub-1", DisplayName: "Google 用户"},
	}
	registry := &fakeRegistry{
		providers: map[pkgauth.AuthMethod]*fakeProvider{
			pkgauth.AuthMethodGitHub: github,
			pkgauth.AuthMethodGoogle: google,
		},
		enabled: []pkgauth.AuthMethod{pkgauth.AuthMethodGitHub, pkgauth.AuthMethodGoogle},
	}
	accountSvc := account.NewService(db, accounts, identities, sessions, nil, registry)
	oauthCfg := oauthpkg.Config{
		WebBaseURL:      "http://localhost:5173",
		CallbackBaseURL: "http://localhost:8080",
		StateTTL:        10 * time.Minute,
		ExchangeTTL:     time.Minute,
		GitHub:          oauthpkg.ProviderConfig{Enabled: true, ClientID: "github-client", ClientSecret: "github-secret"},
		Google:          oauthpkg.ProviderConfig{Enabled: true, ClientID: "google-client", ClientSecret: "google-secret"},
	}
	flows := NewOAuthFlowStore(oauthCfg.StateTTL, oauthCfg.ExchangeTTL)
	svc := NewService(db, accounts, identities, accountSvc, sessions, tokens, &OAuthDependencies{
		Config:    oauthCfg,
		Providers: registry,
		Flows:     flows,
	})
	return &authTestEnv{
		t:          t,
		db:         db,
		svc:        svc,
		accounts:   accounts,
		identities: identities,
		accountSvc: accountSvc,
		flows:      flows,
		github:     github,
		google:     google,
		registry:   registry,
	}
}

func (e *authTestEnv) loginVia(t *testing.T, provider *fakeProvider, subject, displayName, returnTo string) (*Result, OAuthCallbackResult) {
	t.Helper()
	provider.identity = oauthpkg.ExternalIdentity{Subject: subject, DisplayName: displayName, FallbackName: "fallback"}
	authorization, err := e.svc.StartOAuthLogin(context.Background(), string(provider.method), returnTo)
	if err != nil {
		t.Fatalf("发起 OAuth 登录失败: %v", err)
	}
	if !strings.Contains(authorization.URL, provider.lastState) || authorization.State != provider.lastState {
		t.Fatalf("授权地址或返回 state 不符: %+v", authorization)
	}
	callback, err := e.svc.CompleteOAuthCallback(context.Background(), string(provider.method), provider.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理 OAuth 回调失败: %v", err)
	}
	if callback.State != authorization.State {
		t.Fatalf("回调结果未保留用于浏览器来源校验的 state: %q != %q", callback.State, authorization.State)
	}
	if callback.Code == "" {
		t.Fatal("OAuth 回调未返回一次性交换码")
	}
	result, err := e.svc.ExchangeOAuthCode(context.Background(), callback.Code)
	if err != nil {
		t.Fatalf("兑换 OAuth 登录码失败: %v", err)
	}
	return result, callback
}

func (e *authTestEnv) registerPasswordUser(t *testing.T, username string) *Result {
	t.Helper()
	result, err := e.svc.Register(context.Background(), RegisterInput{
		Username: username,
		Password: "Passw0rd!",
		Nickname: username,
	})
	if err != nil {
		t.Fatalf("注册密码账号失败: %v", err)
	}
	return result
}

func (e *authTestEnv) bindVia(t *testing.T, provider *fakeProvider, accountID int64, subject string) error {
	t.Helper()
	provider.identity = oauthpkg.ExternalIdentity{Subject: subject, DisplayName: "绑定昵称"}
	if _, err := e.svc.StartOAuthBind(context.Background(), accountID, string(provider.method)); err != nil {
		t.Fatalf("发起绑定失败: %v", err)
	}
	callback, err := e.svc.CompleteOAuthCallback(context.Background(), string(provider.method), provider.lastState, "bind-code", "")
	if err != nil {
		return err
	}
	return e.svc.ConfirmOAuthBind(context.Background(), accountID, string(provider.method), callback.Code)
}

func assertAPIErrorCode(t *testing.T, err error, wantCode string) {
	t.Helper()
	if err == nil {
		t.Fatalf("期望业务码 %s, 实际无错误", wantCode)
	}
	var bizErr *bizerr.Error
	if !errors.As(err, &bizErr) {
		t.Fatalf("期望业务错误 %s, 实际 %T: %v", wantCode, err, err)
	}
	if bizErr.Code.Code != wantCode {
		t.Fatalf("期望业务码 %s, 实际 %s", wantCode, bizErr.Code.Code)
	}
}

func assertRowCount(t *testing.T, env *authTestEnv, model any, want int64) {
	t.Helper()
	var got int64
	if err := env.db.Model(model).Count(&got).Error; err != nil {
		t.Fatalf("统计测试数据行数失败: %v", err)
	}
	if got != want {
		t.Fatalf("期望数据行数 %d, 实际 %d", want, got)
	}
}
