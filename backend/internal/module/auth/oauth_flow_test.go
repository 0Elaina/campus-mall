package auth

import (
	"strings"
	"testing"
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
)

func TestSanitizeOAuthReturnTo(t *testing.T) {
	valid := map[string]string{
		"":                      "/",
		"  ":                    "/",
		"/":                     "/",
		"/checkout?from=cart":   "/checkout?from=cart",
		"/profile?tab=security": "/profile?tab=security",
	}
	for raw, want := range valid {
		got, err := sanitizeOAuthReturnTo(raw)
		if err != nil || got != want {
			t.Fatalf("合法回跳路径 %q 解析异常: got=%q err=%v", raw, got, err)
		}
	}
	invalid := []string{
		"https://evil.example/steal",
		"//evil.example/path",
		"checkout",
		`/\evil.example`,
		"/checkout\r\nSet-Cookie: x=1",
		"/" + strings.Repeat("a", maxOAuthReturnToLength),
	}
	for _, raw := range invalid {
		if _, err := sanitizeOAuthReturnTo(raw); err == nil {
			t.Fatalf("非法回跳路径 %q 未被拒绝", raw)
		} else {
			assertAPIErrorCode(t, err, "VALIDATION_ERROR")
		}
	}
}

func TestOAuthFlowStoreTTLAndSingleUse(t *testing.T) {
	now := time.Date(2026, 12, 28, 10, 0, 0, 0, time.UTC)
	store := NewOAuthFlowStore(time.Minute, 30*time.Second)
	store.now = func() time.Time { return now }

	rawState, err := store.CreateState(pkgauth.AuthMethodGitHub, "verifier-1", OAuthIntentLogin, 0, "/checkout")
	if err != nil {
		t.Fatalf("创建授权状态失败: %v", err)
	}
	state, ok := store.ConsumeState(rawState)
	if !ok || state.Provider != pkgauth.AuthMethodGitHub || state.Intent != OAuthIntentLogin || state.ReturnTo != "/checkout" || state.Verifier != "verifier-1" {
		t.Fatalf("消费授权状态结果不符: ok=%v state=%+v", ok, state)
	}
	if _, ok := store.ConsumeState(rawState); ok {
		t.Fatal("授权状态不应可重复消费")
	}

	expiredState, err := store.CreateState(pkgauth.AuthMethodGoogle, "verifier-2", OAuthIntentBind, 7, "")
	if err != nil {
		t.Fatalf("创建授权状态失败: %v", err)
	}
	now = now.Add(2 * time.Minute)
	if _, ok := store.ConsumeState(expiredState); ok {
		t.Fatal("过期授权状态不应消费成功")
	}

	code, err := store.CreatePendingCode(
		pkgauth.AuthMethodGitHub,
		oauthpkg.ExternalIdentity{Subject: "subject-1", DisplayName: "用户"},
		OAuthIntentLogin,
		0,
		42,
		"/checkout",
	)
	if err != nil {
		t.Fatalf("创建交换码失败: %v", err)
	}
	pending, ok := store.ConsumePendingCode(code)
	if !ok || pending.BoundIdentityID != 42 || pending.Identity.Subject != "subject-1" || pending.ReturnTo != "/checkout" {
		t.Fatalf("消费交换码结果不符: ok=%v pending=%+v", ok, pending)
	}
	if _, ok := store.ConsumePendingCode(code); ok {
		t.Fatal("交换码不应可重复消费")
	}

	expiredCode, err := store.CreatePendingCode(
		pkgauth.AuthMethodGoogle,
		oauthpkg.ExternalIdentity{Subject: "subject-2"},
		OAuthIntentBind,
		43,
		0,
		"",
	)
	if err != nil {
		t.Fatalf("创建交换码失败: %v", err)
	}
	now = now.Add(time.Minute)
	if _, ok := store.ConsumePendingCode(expiredCode); ok {
		t.Fatal("过期交换码不应消费成功")
	}
}
