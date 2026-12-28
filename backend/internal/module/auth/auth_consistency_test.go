package auth

import (
	"context"
	"slices"
	"testing"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

func TestLoginDoesNotLeaveSessionWhenAuthMethodsQueryFails(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	env.registerPasswordUser(t, "alice_login_tx")
	if err := env.db.Exec("ALTER TABLE account_identities RENAME TO account_identities_tmp").Error; err != nil {
		t.Fatalf("模拟登录方式查询失败失败: %v", err)
	}
	_, err := env.svc.Login(ctx, LoginInput{
		Username:            "alice_login_tx",
		Password:            "Passw0rd!",
		ExpectedAccountType: pkgauth.AccountTypeUser,
	})
	if err == nil {
		t.Fatal("登录方式查询失败时密码登录应返回错误")
	}
	assertRowCount(t, env, &Session{}, 1)
	if err := env.db.Exec("ALTER TABLE account_identities_tmp RENAME TO account_identities").Error; err != nil {
		t.Fatalf("恢复身份表失败: %v", err)
	}
	result, err := env.svc.Login(ctx, LoginInput{
		Username:            "alice_login_tx",
		Password:            "Passw0rd!",
		ExpectedAccountType: pkgauth.AccountTypeUser,
	})
	if err != nil {
		t.Fatalf("恢复后密码登录失败: %v", err)
	}
	if !slices.Equal(result.AuthMethods, []pkgauth.AuthMethod{pkgauth.AuthMethodPassword}) {
		t.Fatalf("密码登录返回的登录方式不符: %v", result.AuthMethods)
	}
	assertRowCount(t, env, &Session{}, 2)
}

func TestRefreshKeepsOldTokenUsableWhenAuthMethodsQueryFails(t *testing.T) {
	env := newAuthTestEnv(t)
	ctx := context.Background()
	registered := env.registerPasswordUser(t, "alice_refresh_tx")
	oldRefreshToken := registered.Tokens.RefreshToken

	if err := env.db.Exec("ALTER TABLE account_identities RENAME TO account_identities_tmp").Error; err != nil {
		t.Fatalf("模拟登录方式查询失败失败: %v", err)
	}
	if _, err := env.svc.Refresh(ctx, oldRefreshToken); err == nil {
		t.Fatal("登录方式查询失败时刷新应返回错误")
	}
	if err := env.db.Exec("ALTER TABLE account_identities_tmp RENAME TO account_identities").Error; err != nil {
		t.Fatalf("恢复身份表失败: %v", err)
	}
	refreshed, err := env.svc.Refresh(ctx, oldRefreshToken)
	if err != nil {
		t.Fatalf("旧刷新令牌在查询失败后应保持可用: %v", err)
	}
	if refreshed.Tokens.RefreshToken == oldRefreshToken {
		t.Fatal("刷新成功后应轮换刷新令牌")
	}
	if !slices.Equal(refreshed.AuthMethods, []pkgauth.AuthMethod{pkgauth.AuthMethodPassword}) {
		t.Fatalf("刷新返回的登录方式不符: %v", refreshed.AuthMethods)
	}
	if _, err := env.svc.Refresh(ctx, oldRefreshToken); err == nil {
		t.Fatal("成功轮换后旧刷新令牌应失效")
	} else {
		assertAPIErrorCode(t, err, "INVALID_REFRESH_TOKEN")
	}
}
