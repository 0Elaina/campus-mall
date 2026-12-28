package auth

import (
	"context"
	"slices"
	"testing"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

func TestPasswordAccountBindUnbindAndAuthMethods(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	registered := env.registerPasswordUser(t, "alice01")
	accountID := registered.Account.ID
	assertMethods(t, env, accountID, pkgauth.AuthMethodPassword)

	if err := env.bindVia(t, env.github, accountID, "gh-alice"); err != nil {
		t.Fatalf("绑定 GitHub 失败: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodPassword, pkgauth.AuthMethodGitHub)
	if err := env.bindVia(t, env.google, accountID, "google-alice"); err != nil {
		t.Fatalf("绑定 Google 失败: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodPassword, pkgauth.AuthMethodGitHub, pkgauth.AuthMethodGoogle)

	if err := env.bindVia(t, env.github, accountID, "gh-alice"); err != nil {
		t.Fatalf("重复绑定同一身份应幂等成功: %v", err)
	}
	if err := env.svc.UnbindOAuth(ctx, accountID, "github"); err != nil {
		t.Fatalf("解绑 GitHub 失败: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodPassword, pkgauth.AuthMethodGoogle)
	if err := env.svc.UnbindOAuth(ctx, accountID, "google"); err != nil {
		t.Fatalf("解绑 Google 失败: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodPassword)
	if err := env.svc.UnbindOAuth(ctx, accountID, "google"); err != nil {
		t.Fatalf("重复解绑应幂等成功: %v", err)
	}
	assertRowCount(t, env, &Session{}, 1)
}

func TestOAuthBindingConflicts(t *testing.T) {
	env := newAuthTestEnv(t)
	alice := env.registerPasswordUser(t, "alice02")
	bob := env.registerPasswordUser(t, "bobby02")

	if err := env.bindVia(t, env.github, alice.Account.ID, "shared-gh"); err != nil {
		t.Fatalf("绑定 GitHub 失败: %v", err)
	}
	err := env.bindVia(t, env.github, bob.Account.ID, "shared-gh")
	assertAPIErrorCode(t, err, "OAUTH_IDENTITY_ALREADY_BOUND")

	if err := env.bindVia(t, env.github, bob.Account.ID, "bob-gh"); err != nil {
		t.Fatalf("绑定 GitHub 失败: %v", err)
	}
	err = env.bindVia(t, env.github, bob.Account.ID, "another-gh")
	assertAPIErrorCode(t, err, "OAUTH_PROVIDER_ALREADY_BOUND")
	assertMethods(t, env, bob.Account.ID, pkgauth.AuthMethodPassword, pkgauth.AuthMethodGitHub)
	assertRowCount(t, env, &account.Identity{}, 2)
}

func TestPureOAuthAccountLastMethodAndPasswordBoundaries(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	created, _ := env.loginVia(t, env.github, "pure-gh", "纯第三方用户", "/")
	accountID := created.Account.ID
	assertMethods(t, env, accountID, pkgauth.AuthMethodGitHub)

	err := env.svc.UnbindOAuth(ctx, accountID, "github")
	assertAPIErrorCode(t, err, "LAST_AUTH_METHOD")
	assertMethods(t, env, accountID, pkgauth.AuthMethodGitHub)

	if err := env.bindVia(t, env.google, accountID, "pure-google"); err != nil {
		t.Fatalf("绑定 Google 失败: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodGitHub, pkgauth.AuthMethodGoogle)

	env.registry.enabled = []pkgauth.AuthMethod{pkgauth.AuthMethodGitHub}
	err = env.svc.UnbindOAuth(ctx, accountID, "github")
	assertAPIErrorCode(t, err, "LAST_AUTH_METHOD")
	assertMethods(t, env, accountID, pkgauth.AuthMethodGitHub, pkgauth.AuthMethodGoogle)

	if err := env.svc.UnbindOAuth(ctx, accountID, "google"); err != nil {
		t.Fatalf("提供方停用后仍应允许解绑已有绑定: %v", err)
	}
	assertMethods(t, env, accountID, pkgauth.AuthMethodGitHub)
	err = env.svc.UnbindOAuth(ctx, accountID, "github")
	assertAPIErrorCode(t, err, "LAST_AUTH_METHOD")

	_, err = env.svc.Login(ctx, LoginInput{
		Username:            created.Account.Username,
		Password:            "AnyPassword1!",
		ExpectedAccountType: pkgauth.AccountTypeUser,
	})
	assertAPIErrorCode(t, err, "INVALID_CREDENTIALS")

	err = env.accountSvc.ChangePassword(ctx, accountID, "old-password", "NewPassw0rd!")
	assertAPIErrorCode(t, err, "PASSWORD_NOT_CONFIGURED")
	err = env.accountSvc.ResetPassword(ctx, account.ResetPasswordInput{
		AccountType: pkgauth.AccountTypeUser,
		AccountID:   accountID,
		NewPassword: "ResetPassw0rd!",
	})
	assertAPIErrorCode(t, err, "PASSWORD_NOT_CONFIGURED")

	loaded, err := env.accounts.FindByID(ctx, accountID)
	if err != nil {
		t.Fatalf("查询纯 OAuth 账号失败: %v", err)
	}
	if loaded.HasPassword() {
		t.Fatal("纯 OAuth 账号不应产生本地密码哈希")
	}
}

func TestAdminResetPasswordStillWorksForPasswordAccount(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	registered := env.registerPasswordUser(t, "carol03")
	err := env.accountSvc.ResetPassword(ctx, account.ResetPasswordInput{
		AccountType: pkgauth.AccountTypeUser,
		AccountID:   registered.Account.ID,
		NewPassword: "ResetPassw0rd!",
	})
	if err != nil {
		t.Fatalf("重置密码账号失败: %v", err)
	}
	loaded, err := env.accounts.FindByID(ctx, registered.Account.ID)
	if err != nil {
		t.Fatalf("查询重置后账号失败: %v", err)
	}
	if !loaded.HasPassword() || !pkgauth.VerifyPassword(*loaded.PasswordHash, "ResetPassw0rd!") {
		t.Fatal("重置后的密码哈希未生效")
	}
}

func assertMethods(t *testing.T, env *authTestEnv, accountID int64, want ...pkgauth.AuthMethod) {
	t.Helper()
	acc, err := env.accounts.FindByID(context.Background(), accountID)
	if err != nil {
		t.Fatalf("查询账号失败: %v", err)
	}
	got, err := env.accountSvc.AuthMethods(context.Background(), acc)
	if err != nil {
		t.Fatalf("查询登录方式失败: %v", err)
	}
	if !slices.Equal(got, want) {
		t.Fatalf("登录方式不符: got=%v want=%v", got, want)
	}
}
