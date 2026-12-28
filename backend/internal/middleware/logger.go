package middleware

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// RequestLogger 使用全局 slog 记录每次 HTTP 请求，并统一落入滚动日志文件。
func RequestLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.Path
		rawQuery := c.Request.URL.RawQuery

		c.Next()

		status := c.Writer.Status()
		attrs := []any{
			"request_id", GetRequestID(c),
			"method", c.Request.Method,
			"path", path,
			"status", status,
			"latency_ms", time.Since(start).Milliseconds(),
			"client_ip", c.ClientIP(),
		}
		if rawQuery != "" {
			attrs = append(attrs, "query", redactSensitiveQuery(rawQuery))
		}

		ctx := c.Request.Context()
		switch {
		case status >= http.StatusInternalServerError:
			slog.ErrorContext(ctx, "HTTP 请求", attrs...)
		case status >= http.StatusBadRequest:
			slog.WarnContext(ctx, "HTTP 请求", attrs...)
		default:
			slog.InfoContext(ctx, "HTTP 请求", attrs...)
		}
	}
}
