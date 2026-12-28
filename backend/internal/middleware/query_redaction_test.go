package middleware

import "testing"

func TestRedactSensitiveQuery(t *testing.T) {
	raw := "code=provider-code&state=oauth-state&provider=github&redirect_uri=http%3A%2F%2Flocalhost"
	got := redactSensitiveQuery(raw)
	want := "code=REDACTED&provider=github&redirect_uri=http%3A%2F%2Flocalhost&state=REDACTED"
	if got != want {
		t.Fatalf("敏感查询参数脱敏不符: got=%q want=%q", got, want)
	}
	if got := redactSensitiveQuery("provider=github&page=2"); got != "provider=github&page=2" {
		t.Fatalf("普通查询参数不应被改写: %q", got)
	}
	if got := redactSensitiveQuery("access_token=a&refresh_token=b&id_token=c&token=d"); got != "access_token=REDACTED&id_token=REDACTED&refresh_token=REDACTED&token=REDACTED" {
		t.Fatalf("其他认证查询参数未完全脱敏: %q", got)
	}
	if got := redactSensitiveQuery("code=%zz"); got != "REDACTED" {
		t.Fatalf("无法解析的查询串应整体脱敏: %q", got)
	}
	if got := redactSensitiveQuery(""); got != "" {
		t.Fatalf("空查询串应返回空串: %q", got)
	}
}
