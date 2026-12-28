package auth

import (
	"net/url"
	"testing"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

func TestBuildOAuthRedirectURL(t *testing.T) {
	loginTarget := buildOAuthRedirectURL("http://localhost:5173", OAuthCallbackResult{
		Intent:   OAuthIntentLogin,
		Provider: pkgauth.AuthMethodGitHub,
		State:    "browser-bound-state",
		ReturnTo: "/checkout?from=cart",
		Code:     "one-time-code",
	}, nil)
	parsed, err := url.Parse(loginTarget)
	if err != nil {
		t.Fatalf("解析登录回跳地址失败: %v", err)
	}
	if parsed.Path != oauthCallbackPath || parsed.Fragment != "code=one-time-code" {
		t.Fatalf("登录回跳路径或片段不符: %s", loginTarget)
	}
	query := parsed.Query()
	if query.Get("status") != "success" || query.Get("return_to") != "/checkout?from=cart" ||
		query.Get("intent") != "login" || query.Get("provider") != "github" || query.Get("state") != "browser-bound-state" {
		t.Fatalf("登录回跳查询参数不符: %v", query)
	}

	bindTarget := buildOAuthRedirectURL("http://localhost:5173/", OAuthCallbackResult{
		Intent:   OAuthIntentBind,
		Provider: pkgauth.AuthMethodGoogle,
		State:    "bind-state",
		Code:     "bind-pending-code",
	}, nil)
	parsed, err = url.Parse(bindTarget)
	if err != nil {
		t.Fatalf("解析绑定回跳地址失败: %v", err)
	}
	query = parsed.Query()
	if query.Get("status") != "success" || query.Get("intent") != "bind" || query.Get("provider") != "google" ||
		query.Get("state") != "bind-state" || parsed.Fragment != "code=bind-pending-code" || query.Get("return_to") != "" {
		t.Fatalf("绑定回跳参数不符: %s", bindTarget)
	}

	errorTarget := buildOAuthRedirectURL("http://localhost:5173", OAuthCallbackResult{
		Intent:   OAuthIntentBind,
		Provider: pkgauth.AuthMethodGitHub,
		State:    "bind-state",
	}, bizerr.New(account.LAST_AUTH_METHOD))
	parsed, err = url.Parse(errorTarget)
	if err != nil {
		t.Fatalf("解析失败回跳地址失败: %v", err)
	}
	query = parsed.Query()
	if query.Get("status") != "error" || query.Get("error") != "LAST_AUTH_METHOD" ||
		query.Get("intent") != "bind" || query.Get("provider") != "github" || query.Get("state") != "bind-state" {
		t.Fatalf("失败回跳参数不符: %s", errorTarget)
	}
}
