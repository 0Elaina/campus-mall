package middleware

import (
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

const (
	HeaderRequestID = "X-Request-ID"
	ctxKeyRequestID = "request_id"
)

// RequestID 透传或生成基于 UUIDv7 的请求追踪标识，并回写响应头。
func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		reqID := strx.DefaultIfBlank(c.GetHeader(HeaderRequestID), "")
		if reqID == "" {
			if id, err := uuid.NewV7(); err == nil {
				reqID = id.String()
			} else {
				reqID = uuid.NewString()
			}
		}

		c.Set(ctxKeyRequestID, reqID)
		c.Header(HeaderRequestID, reqID)
		c.Next()
	}
}

// GetRequestID 从 Gin 上下文中读取当前请求的 Request ID。
func GetRequestID(c *gin.Context) string {
	if v, ok := c.Get(ctxKeyRequestID); ok {
		if id, ok := v.(string); ok {
			return id
		}
	}
	return ""
}
