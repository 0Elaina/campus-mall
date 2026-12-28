package auth

import (
	"net/url"
	"strings"
	"unicode"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const maxOAuthReturnToLength = 512

// sanitizeOAuthReturnTo 仅允许站内相对路径，避免回调后跳转到外部站点。
func sanitizeOAuthReturnTo(raw string) (string, error) {
	value := strings.TrimSpace(raw)
	if value == "" {
		return "/", nil
	}
	if len(value) > maxOAuthReturnToLength || strings.ContainsAny(value, "\\") || hasControlRune(value) {
		return "", invalidOAuthReturnTo()
	}
	parsed, err := url.Parse(value)
	if err != nil || parsed.IsAbs() || parsed.Host != "" || parsed.User != nil || parsed.Scheme != "" {
		return "", invalidOAuthReturnTo()
	}
	if !strings.HasPrefix(parsed.Path, "/") || strings.HasPrefix(parsed.Path, "//") {
		return "", invalidOAuthReturnTo()
	}
	return parsed.String(), nil
}

func hasControlRune(value string) bool {
	for _, r := range value {
		if unicode.IsControl(r) {
			return true
		}
	}
	return false
}

func invalidOAuthReturnTo() error {
	return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
		Field:   "return_to",
		Message: "必须是站内相对路径",
	})
}
