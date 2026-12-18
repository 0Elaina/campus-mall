package router

import (
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
)

// Deps 聚合路由装配所需的基础设施依赖，后续业务模块按需扩展。
type Deps struct {
	Server config.ServerConfig
	DB     *gorm.DB
	Store  *filestore.LocalStore
	Tokens *auth.TokenManager
}

type healthStatus struct {
	Status string `json:"status"`
}

// New 初始化 Gin 引擎、全局中间件与基础路由。
func New(deps Deps) *gin.Engine {
	if deps.Server.Mode != "" {
		gin.SetMode(deps.Server.Mode)
	}
	registerValidatorTagNames()

	r := gin.New()
	_ = r.SetTrustedProxies(nil)
	r.HandleMethodNotAllowed = true
	r.Use(
		middleware.RequestID(),
		middleware.RequestLogger(),
		middleware.Recovery(),
		middleware.CORS(deps.Server.CORSAllowedOrigins),
	)

	r.NoRoute(func(c *gin.Context) {
		apiresponse.ErrorWithCode(c, apicode.NOT_FOUND)
	})
	r.NoMethod(func(c *gin.Context) {
		apiresponse.ErrorWithCode(c, apicode.METHOD_NOT_ALLOWED)
	})

	if deps.Store != nil {
		r.Static(deps.Store.URLPrefix(), deps.Store.Dir())
	}

	v1 := r.Group("/api/v1")
	v1.GET("/health", func(c *gin.Context) {
		sqlDB, err := deps.DB.DB()
		if err != nil {
			apiresponse.Error(c, bizerr.Wrap(apicode.INTERNAL_ERROR, err))
			return
		}
		if err := sqlDB.PingContext(c.Request.Context()); err != nil {
			apiresponse.Error(c, bizerr.Wrap(apicode.INTERNAL_ERROR, err))
			return
		}
		apiresponse.Success(c, healthStatus{Status: "ok"})
	})

	return r
}
