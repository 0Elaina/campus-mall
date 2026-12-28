package auth

import (
	"context"
	"testing"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
)

func TestOAuthCallbackDefersLocalWritesUntilConfirmation(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()

	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	if callback.Code == "" || callback.Intent != OAuthIntentLogin {
		t.Fatalf("回调应返回登录待确认凭证: %+v", callback)
	}
	assertRowCount(t, env, &account.UserAccount{}, 0)
	assertRowCount(t, env, &account.Identity{}, 0)
	assertRowCount(t, env, &Session{}, 0)

	result, err := env.svc.ExchangeOAuthCode(ctx, callback.Code)
	if err != nil {
		t.Fatalf("兑换登录凭证失败: %v", err)
	}
	assertRowCount(t, env, &account.UserAccount{}, 1)
	assertRowCount(t, env, &account.Identity{}, 1)
	assertRowCount(t, env, &Session{}, 1)

	alice := env.registerPasswordUser(t, "alice_review")
	env.github.identity = oauthpkg.ExternalIdentity{Subject: "gh-alice-review", DisplayName: "Alice"}
	if _, err := env.svc.StartOAuthBind(ctx, alice.Account.ID, "github"); err != nil {
		t.Fatalf("发起绑定失败: %v", err)
	}
	bindCallback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "bind-code", "")
	if err != nil {
		t.Fatalf("处理绑定回调失败: %v", err)
	}
	if bindCallback.Code == "" || bindCallback.Intent != OAuthIntentBind {
		t.Fatalf("绑定回调应返回待确认凭证: %+v", bindCallback)
	}
	assertMethods(t, env, alice.Account.ID, pkgauth.AuthMethodPassword)
	assertRowCount(t, env, &account.Identity{}, 1)

	err = env.svc.ConfirmOAuthBind(ctx, result.Account.ID, "github", bindCallback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertMethods(t, env, alice.Account.ID, pkgauth.AuthMethodPassword)

	if _, err := env.svc.StartOAuthBind(ctx, alice.Account.ID, "github"); err != nil {
		t.Fatalf("重新发起绑定失败: %v", err)
	}
	bindCallback, err = env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "bind-code", "")
	if err != nil {
		t.Fatalf("重新处理绑定回调失败: %v", err)
	}
	if err := env.svc.ConfirmOAuthBind(ctx, alice.Account.ID, "github", bindCallback.Code); err != nil {
		t.Fatalf("同一账号确认绑定失败: %v", err)
	}
	assertMethods(t, env, alice.Account.ID, pkgauth.AuthMethodPassword, pkgauth.AuthMethodGitHub)
}

func TestOAuthExchangeRejectsUnboundOrDisabledAccountAfterCallback(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	alice := env.registerPasswordUser(t, "alice_exchange")
	if err := env.bindVia(t, env.github, alice.Account.ID, "gh-alice-review"); err != nil {
		t.Fatalf("绑定 GitHub 失败: %v", err)
	}

	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	if err := env.svc.UnbindOAuth(ctx, alice.Account.ID, "github"); err != nil {
		t.Fatalf("回调后解绑失败: %v", err)
	}
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertRowCount(t, env, &Session{}, 1)

	if err := env.bindVia(t, env.github, alice.Account.ID, "gh-alice-review-2"); err != nil {
		t.Fatalf("重新绑定 GitHub 失败: %v", err)
	}
	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err = env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	if err := env.db.Model(&account.UserAccount{}).
		Where("id = ?", alice.Account.ID).
		Update("status", account.StatusDisabled).Error; err != nil {
		t.Fatalf("禁用账号失败: %v", err)
	}
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "ACCOUNT_DISABLED")
	assertRowCount(t, env, &Session{}, 1)
}

func TestOAuthConfirmBindRejectsLoginIntent(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	alice := env.registerPasswordUser(t, "alice_intent")
	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	err = env.svc.ConfirmOAuthBind(ctx, alice.Account.ID, "github", callback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertMethods(t, env, alice.Account.ID, pkgauth.AuthMethodPassword)
	assertRowCount(t, env, &account.UserAccount{}, 1)
	assertRowCount(t, env, &account.Identity{}, 0)
}

func TestOAuthExchangeRejectsIdentityReboundToSameAccount(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	alice := env.registerPasswordUser(t, "alice_rebind_same")
	if err := env.bindVia(t, env.github, alice.Account.ID, "gh-rebind-same"); err != nil {
		t.Fatalf("绑定 GitHub 失败: %v", err)
	}
	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	if err := env.svc.UnbindOAuth(ctx, alice.Account.ID, "github"); err != nil {
		t.Fatalf("解绑 GitHub 失败: %v", err)
	}
	if err := env.bindVia(t, env.github, alice.Account.ID, "gh-rebind-same"); err != nil {
		t.Fatalf("重新绑定同一 GitHub 身份失败: %v", err)
	}
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertRowCount(t, env, &Session{}, 1)
}

func TestOAuthExchangeRejectsIdentityBoundAfterUnboundCallback(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	alice := env.registerPasswordUser(t, "alice_bound_later")
	env.github.identity = oauthpkg.ExternalIdentity{Subject: "gh-bound-later", DisplayName: "Later"}
	if _, err := env.svc.StartOAuthLogin(ctx, "github", "/"); err != nil {
		t.Fatalf("发起登录失败: %v", err)
	}
	callback, err := env.svc.CompleteOAuthCallback(ctx, "github", env.github.lastState, "auth-code", "")
	if err != nil {
		t.Fatalf("处理回调失败: %v", err)
	}
	if err := env.bindVia(t, env.github, alice.Account.ID, "gh-bound-later"); err != nil {
		t.Fatalf("回调后绑定同一 GitHub 身份失败: %v", err)
	}
	_, err = env.svc.ExchangeOAuthCode(ctx, callback.Code)
	assertAPIErrorCode(t, err, "OAUTH_EXCHANGE_CODE_INVALID")
	assertRowCount(t, env, &Session{}, 1)
}
