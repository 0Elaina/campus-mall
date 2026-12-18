package middleware

import (
	"net/http"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

const HeaderIdempotencyKey = "Idempotency-Key"

// CORS 按白名单配置跨域策略，兼容 Web、桌面端及移动端常用请求头。
func CORS(allowedOrigins []string) gin.HandlerFunc {
	return cors.New(cors.Config{
		AllowOrigins: allowedOrigins,
		AllowMethods: []string{
			http.MethodGet,
			http.MethodPost,
			http.MethodPut,
			http.MethodPatch,
			http.MethodDelete,
			http.MethodOptions,
		},
		AllowHeaders: []string{
			"Authorization",
			"Content-Type",
			HeaderRequestID,
			HeaderIdempotencyKey,
		},
		ExposeHeaders: []string{
			HeaderRequestID,
		},
		MaxAge: 12 * time.Hour,
	})
}
