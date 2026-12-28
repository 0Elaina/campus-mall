package auth

import (
	"errors"
	"strings"
	"testing"
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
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

	code, err := store.CreateExchangeCode(42)
	if err != nil {
		t.Fatalf("创建交换码失败: %v", err)
	}
	accountID, ok := store.ConsumeExchangeCode(code)
	if !ok || accountID != 42 {
		t.Fatalf("消费交换码结果不符: ok=%v accountID=%d", ok, accountID)
	}
	if _, ok := store.ConsumeExchangeCode(code); ok {
		t.Fatal("交换码不应可重复消费")
	}

	expiredCode, err := store.CreateExchangeCode(43)
	if err != nil {
		t.Fatalf("创建交换码失败: %v", err)
	}
	now = now.Add(time.Minute)
	if _, ok := store.ConsumeExchangeCode(expiredCode); ok {
		t.Fatal("过期交换码不应消费成功")
	}
}

func TestOAuthFlowStoreCapacity(t *testing.T) {
	now := time.Date(2026, 12, 28, 10, 0, 0, 0, time.UTC)
	store := NewOAuthFlowStore(time.Minute, time.Minute)
	store.now = func() time.Time { return now }

	for i := 0; i < maxPendingOAuthStates; i++ {
		if _, err := store.CreateState(pkgauth.AuthMethodGitHub, "verifier", OAuthIntentLogin, 0, "/"); err != nil {
			t.Fatalf("容量内创建授权状态失败: %v", err)
		}
	}
	if _, err := store.CreateState(pkgauth.AuthMethodGitHub, "verifier", OAuthIntentLogin, 0, "/"); !errors.Is(err, ErrOAuthFlowBusy) {
		t.Fatalf("超出容量应返回忙错误, 实际: %v", err)
	}
	now = now.Add(2 * time.Minute)
	if _, err := store.CreateState(pkgauth.AuthMethodGitHub, "verifier", OAuthIntentLogin, 0, "/"); err != nil {
		t.Fatalf("过期状态清理后应可重新创建: %v", err)
	}
}
