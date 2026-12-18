package timex

import "time"

// NowUTC 返回当前 UTC 时间，用于全项目时间写入与计算统一口径。
func NowUTC() time.Time {
	return time.Now().UTC()
}

// FormatRFC3339 将时间格式化为 UTC RFC3339 字符串。
func FormatRFC3339(t time.Time) string {
	return t.UTC().Format(time.RFC3339)
}
