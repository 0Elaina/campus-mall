package strx

import "strings"

// HasText 判断字符串去除首尾空白后是否包含非空字符。
func HasText(s string) bool {
	return strings.TrimSpace(s) != ""
}

// IsBlank 判断字符串是否为空或仅包含空白字符。
func IsBlank(s string) bool {
	return strings.TrimSpace(s) == ""
}

// DefaultIfBlank 若字符串包含非空字符则返回去空白后的结果，否则返回默认值。
func DefaultIfBlank(s, fallback string) string {
	if trimmed := strings.TrimSpace(s); trimmed != "" {
		return trimmed
	}
	return fallback
}

// EscapeLike 转义 SQL LIKE 语句中的通配符与转义符（配合 ESCAPE '\' 使用）。
func EscapeLike(s string) string {
	return strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(s)
}
