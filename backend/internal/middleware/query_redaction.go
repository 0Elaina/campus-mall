package middleware

import (
	"net/url"
	"strings"
)

var sensitiveQueryKeys = map[string]struct{}{
	"code":          {},
	"state":         {},
	"access_token":  {},
	"refresh_token": {},
	"token":         {},
	"id_token":      {},
}

// redactSensitiveQuery 将认证相关查询参数的值替换为 REDACTED，其他参数保持原样。
func redactSensitiveQuery(raw string) string {
	if raw == "" {
		return ""
	}
	values, err := url.ParseQuery(raw)
	if err != nil {
		return "REDACTED"
	}
	redacted := false
	for key := range values {
		if _, ok := sensitiveQueryKeys[strings.ToLower(key)]; !ok {
			continue
		}
		values[key] = []string{"REDACTED"}
		redacted = true
	}
	if !redacted {
		return raw
	}
	return values.Encode()
}
