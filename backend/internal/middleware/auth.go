package middleware

import (
	"slices"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

const (
	headerAuthorization = "Authorization"
	bearerPrefix        = "Bearer "
	ctxKeyPrincipal     = "auth_principal"
)

// Auth 校验请求头中的 Bearer Access Token，并将解析后的 Principal 注入上下文。
func Auth(tokens *auth.TokenManager) gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader(headerAuthorization)
		if !strings.HasPrefix(header, bearerPrefix) {
			apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
			c.Abort()
			return
		}

		principal, err := tokens.ParseAccessToken(strings.TrimPrefix(header, bearerPrefix))
		if err != nil {
			apiresponse.Error(c, err)
			c.Abort()
			return
		}

		c.Set(ctxKeyPrincipal, principal)
		c.Next()
	}
}

// CurrentPrincipal 从 Gin 上下文中读取当前认证主体。
func CurrentPrincipal(c *gin.Context) (auth.Principal, bool) {
	v, ok := c.Get(ctxKeyPrincipal)
	if !ok {
		return auth.Principal{}, false
	}
	p, ok := v.(auth.Principal)
	return p, ok
}

// RequireAccountType 校验当前认证主体的账号类型是否在允许范围内。
func RequireAccountType(allowed ...auth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		p, ok := CurrentPrincipal(c)
		if !ok {
			apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
			c.Abort()
			return
		}
		if !slices.Contains(allowed, p.AccountType) {
			apiresponse.ErrorWithCode(c, apicode.FORBIDDEN)
			c.Abort()
			return
		}
		c.Next()
	}
}

// RequireRole 校验当前认证主体的角色是否在允许范围内。
func RequireRole(allowed ...auth.Role) gin.HandlerFunc {
	return func(c *gin.Context) {
		p, ok := CurrentPrincipal(c)
		if !ok {
			apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
			c.Abort()
			return
		}
		if !slices.Contains(allowed, p.Role) {
			apiresponse.ErrorWithCode(c, apicode.FORBIDDEN)
			c.Abort()
			return
		}
		c.Next()
	}
}
