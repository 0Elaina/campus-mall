package auth

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

func TestOAuthLoginCreatesAndReusesAccount(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()

	first, callback := env.loginVia(t, env.github, "10001", "  张三 \n 同学 ", "/checkout?from=cart")
	if callback.ReturnTo != "/checkout?from=cart" {
		t.Fatalf("回跳路径未保留: %q", callback.ReturnTo)
	}
	if env.github.lastCode != "auth-code" || env.github.lastVerifier == "" {
		t.Fatalf("授权码或 PKCE verifier 未正确传递: code=%q verifier=%q", env.github.lastCode, env.github.lastVerifier)
	}
	acc := first.Account
	if !strings.HasPrefix(acc.Username, "user_") || len(acc.Username) != len("user_")+10 {
		t.Fatalf("第三方账号用户名格式不符: %q", acc.Username)
	}
	if acc.Nickname != "张三 同学" {
		t.Fatalf("第三方昵称规范化不符: %q", acc.Nickname)
	}
	if acc.HasPassword() || acc.AccountType != pkgauth.AccountTypeUser || acc.Role != pkgauth.RoleUser || !acc.IsActive() {
		t.Fatalf("第三方新账号属性不符: %+v", acc)
	}
	if len(first.AuthMethods) != 1 || first.AuthMethods[0] != pkgauth.AuthMethodGitHub {
		t.Fatalf("第三方新账号登录方式不符: %v", first.AuthMethods)
	}
	if first.Tokens.AccessToken == "" || first.Tokens.RefreshToken == "" {
		t.Fatal("第三方登录未签发双令牌")
	}

	if _, err := env.svc.ExchangeOAuthCode(ctx, callback.Code); err == nil {
		t.Fatal("一次性交换码不应可重复兑换")
	} else {
		assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	}

	second, _ := env.loginVia(t, env.github, "10001", "改名后的昵称", "/")
	if second.Account.ID != acc.ID {
		t.Fatalf("同一第三方身份重复登录创建了不同账号: %d != %d", second.Account.ID, acc.ID)
	}
	if second.Account.Nickname != acc.Nickname {
		t.Fatalf("重复登录不应覆盖本地昵称: %q", second.Account.Nickname)
	}
	if len(second.AuthMethods) != 1 || second.AuthMethods[0] != pkgauth.AuthMethodGitHub {
		t.Fatalf("重复登录登录方式不符: %v", second.AuthMethods)
	}

	assertRowCount(t, env, &account.UserAccount{}, 1)
	assertRowCount(t, env, &account.Identity{}, 1)
	assertRowCount(t, env, &Session{}, 2)
}

func TestOAuthLoginRejectsDisabledAccount(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	created, _ := env.loginVia(t, env.github, "10002", "禁用用户", "/")
	if err := env.db.Model(&account.UserAccount{}).
		Where("id = ?", created.Account.ID).
		Update("status", account.StatusDisabled).Error; err != nil {
		t.Fatalf("禁用测试账号失败: %v", err)
	}

	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起禁用账号登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("回调阶段不应提前写入或拒绝账号: %v", err)
	}
	if callback.Code == "" {
		t.Fatal("来源确认前应返回一次性待确认凭证")
	}
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "ACCOUNT_DISABLED")
	assertRowCount(t, env, &account.UserAccount{}, 1)
	assertRowCount(t, env, &Session{}, 1)
}

func TestOAuthCallbackValidationAndProviderErrors(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()

	_, err := env.svc.CompleteOAuthCallback(ctx, "github", "unknown-state", "code", "")
	assertAPIErrorCode(t, err, "OAUTH_STATE_INVALID")

	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	_, err = env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "", "access_denied")
	assertAPIErrorCode(t, err, "OAUTH_PROVIDER_DENIED")
	_, err = env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "code", "")
	assertAPIErrorCode(t, err, "OAUTH_STATE_INVALID")

	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	env.github.exchangeErr = errors.New("上游暂时不可用")
	_, err = env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "code", "")
	assertAPIErrorCode(t, err, "OAUTH_PROVIDER_ERROR")
	env.github.exchangeErr = nil

	_, err = env.svc.StartOAuthLogin(ctx, "github", "https://evil.example/steal")
	assertAPIErrorCode(t, err, "VALIDATION_ERROR")
	_, err = env.svc.StartOAuthLogin(ctx, "unknown", "/")
	assertAPIErrorCode(t, err, "OAUTH_PROVIDER_DISABLED")

	env.registry.enabled = []pkgauth.AuthMethod{pkgauth.AuthMethodGitHub}
	_, err = env.svc.StartOAuthLogin(ctx, "google", "/")
	assertAPIErrorCode(t, err, "OAUTH_PROVIDER_DISABLED")
}

func TestOAuthExchangeCodeExpiresAndRejectsUnknown(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	_, err := env.svc.ExchangeOAuthCode(ctx, "unknown-code")
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")

	if _, err := env.svc.StartOAuthLogin(ctx, "google", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "google", env.google.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	env.flows.now = func() time.Time { return timex.NowUTC().Add(2 * time.Minute) }
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertRowCount(t, env, &account.UserAccount{}, 0)
	assertRowCount(t, env, &account.Identity{}, 0)
}
