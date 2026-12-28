package router

import (
	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
	"gorm.io/gorm"

	_ "github.com/0Elaina/campus-mall/backend/docs"
	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/address"
	"github.com/0Elaina/campus-mall/backend/internal/module/ai"
	authmod "github.com/0Elaina/campus-mall/backend/internal/module/auth"
	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/stats"
	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
)

// Deps 聚合路由装配所需的基础设施与各业务模块处理器依赖。
type Deps struct {
	Server          config.ServerConfig
	DB              *gorm.DB
	Store           *filestore.LocalStore
	Tokens          *pkgauth.TokenManager
	AuthHandler     *authmod.Handler
	AccountHandler  *account.Handler
	CategoryHandler *catalog.CategoryHandler
	ProductHandler  *catalog.ProductHandler
	WalletHandler   *wallet.Handler
	CartHandler     *cart.Handler
	AddressHandler  *address.Handler
	OrderHandler    *order.Handler
	StatsHandler    *stats.Handler
	StoreHandler    *store.Handler
	AIHandler       *ai.Handler
}

type healthStatus struct {
	Status string `json:"status"`
}

// New 初始化 Gin 引擎、全局中间件与各业务模块路由。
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
	if deps.Server.Mode != gin.ReleaseMode {
		r.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))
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

	if deps.AuthHandler != nil {
		authGroup := v1.Group("/auth")
		authGroup.POST("/register", deps.AuthHandler.Register)
		authGroup.POST("/login", deps.AuthHandler.Login(pkgauth.AccountTypeUser))
		authGroup.GET("/oauth/providers", deps.AuthHandler.OAuthProviders)
		authGroup.POST("/oauth/exchange", deps.AuthHandler.OAuthExchange)
		authGroup.POST("/oauth/:provider/authorize", deps.AuthHandler.OAuthAuthorize)
		authGroup.GET("/oauth/:provider/callback", deps.AuthHandler.OAuthCallback)
		oauthBinding := authGroup.Group(
			"/oauth/:provider/binding",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		oauthBinding.POST("", deps.AuthHandler.OAuthBind)
		oauthBinding.POST("/confirm", deps.AuthHandler.OAuthBindConfirm)
		oauthBinding.DELETE("", deps.AuthHandler.OAuthUnbind)
		authGroup.POST("/refresh", deps.AuthHandler.Refresh)
		authGroup.POST("/logout", deps.AuthHandler.Logout)
		authGroup.GET("/me", middleware.Auth(deps.Tokens), deps.AuthHandler.Me)

		// 仅在路由层区分 B 端登录路径，底层逻辑完全复用。
		v1.POST("/admin/auth/login", deps.AuthHandler.Login(pkgauth.AccountTypeAdmin))
	}

	if deps.AccountHandler != nil {
		accountGroup := v1.Group("/account", middleware.Auth(deps.Tokens))
		accountGroup.PATCH("/profile", deps.AccountHandler.UpdateProfile)
		accountGroup.POST("/avatar", deps.AccountHandler.UpdateAvatar)
		accountGroup.PUT("/password", deps.AccountHandler.ChangePassword)
	}

	if deps.CategoryHandler != nil {
		v1.GET("/categories", deps.CategoryHandler.List(true))
	}
	if deps.StoreHandler != nil {
		v1.GET("/store", deps.StoreHandler.Get)
	}
	if deps.ProductHandler != nil {
		v1.GET("/products", deps.ProductHandler.List(true))
		v1.GET("/products/:id", deps.ProductHandler.Detail(true))
	}
	if deps.WalletHandler != nil {
		walletGroup := v1.Group(
			"/wallet",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		walletGroup.GET("", deps.WalletHandler.GetMyWallet)
		walletGroup.POST("/recharges", deps.WalletHandler.Recharge)
		walletGroup.GET("/transactions", deps.WalletHandler.ListMyTransactions)
	}
	if deps.CartHandler != nil {
		cartGroup := v1.Group(
			"/cart",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		cartGroup.GET("", deps.CartHandler.GetCart)
		cartGroup.DELETE("", deps.CartHandler.Clear)
		cartGroup.POST("/items", deps.CartHandler.AddItem)
		cartGroup.PUT("/items/:product_id", deps.CartHandler.UpdateQuantity)
		cartGroup.PATCH("/items/selected", deps.CartHandler.UpdateSelected)
		cartGroup.POST("/items/remove", deps.CartHandler.RemoveItems)
	}
	if deps.AddressHandler != nil {
		addressGroup := v1.Group(
			"/addresses",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		addressGroup.GET("", deps.AddressHandler.List)
		addressGroup.POST("", deps.AddressHandler.Create)
		addressGroup.PUT("/:id", deps.AddressHandler.Update)
		addressGroup.PATCH("/:id/default", deps.AddressHandler.SetDefault)
		addressGroup.DELETE("/:id", deps.AddressHandler.Delete)
	}
	if deps.OrderHandler != nil {
		orderGroup := v1.Group(
			"/orders",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		orderGroup.POST("", deps.OrderHandler.Create)
		orderGroup.GET("", deps.OrderHandler.ListMy)
		orderGroup.GET("/:order_no", deps.OrderHandler.GetMy)
		orderGroup.POST("/:order_no/pay", deps.OrderHandler.Pay)
		orderGroup.POST("/:order_no/cancel", deps.OrderHandler.CancelMy)
		orderGroup.POST("/:order_no/confirm", deps.OrderHandler.Confirm)
	}
	if deps.AIHandler != nil {
		aiGroup := v1.Group(
			"/ai",
			middleware.Auth(deps.Tokens),
			middleware.RequireAccountType(pkgauth.AccountTypeUser),
		)
		aiGroup.POST("/chat", deps.AIHandler.ChatCustomer)
	}

	// 仅在路由层隔离 B 端管理入口。
	managedGroup := v1.Group(
		"/admin",
		middleware.Auth(deps.Tokens),
		middleware.RequireAccountType(pkgauth.AccountTypeAdmin),
	)
	if deps.AccountHandler != nil {
		managedAccounts := managedGroup.Group("/accounts")
		managedAccounts.GET("", deps.AccountHandler.List(pkgauth.AccountTypeUser))
		managedAccounts.PATCH("/status", deps.AccountHandler.BatchUpdateStatus(pkgauth.AccountTypeUser))
		managedAccounts.PUT("/:id/password", deps.AccountHandler.ResetPassword(pkgauth.AccountTypeUser))
	}
	if deps.CategoryHandler != nil {
		managedCategories := managedGroup.Group("/categories")
		managedCategories.GET("", deps.CategoryHandler.ListAll)
		managedCategories.POST("", deps.CategoryHandler.Create)
		managedCategories.PUT("/:id", deps.CategoryHandler.Update)
		managedCategories.DELETE("/:id", deps.CategoryHandler.Delete)
	}
	if deps.ProductHandler != nil {
		managedProducts := managedGroup.Group("/products")
		managedProducts.GET("", deps.ProductHandler.ListAll)
		managedProducts.GET("/:id", deps.ProductHandler.DetailAny)
		managedProducts.POST("", deps.ProductHandler.Create)
		managedProducts.PUT("/:id", deps.ProductHandler.Update)
		managedProducts.POST("/:id/cover", deps.ProductHandler.UpdateCover)
		managedProducts.PATCH("/status", deps.ProductHandler.BatchUpdateStatus)
		managedProducts.PATCH("/:id/stock", deps.ProductHandler.AdjustStock)
	}
	if deps.WalletHandler != nil {
		managedWallets := managedGroup.Group("/wallets")
		managedWallets.GET("/:account_id", deps.WalletHandler.GetAccountWallet)
		managedWallets.POST("/:account_id/adjust", deps.WalletHandler.Adjust)
		managedGroup.GET("/wallet-transactions", deps.WalletHandler.ListAllTransactions)
	}
	if deps.OrderHandler != nil {
		managedOrders := managedGroup.Group("/orders")
		managedOrders.GET("", deps.OrderHandler.ListAll)
		managedOrders.GET("/:order_no", deps.OrderHandler.GetAny)
		managedOrders.POST("/complete", deps.OrderHandler.BatchComplete)
		managedOrders.POST("/:order_no/cancel", deps.OrderHandler.CancelAny)
	}
	if deps.StatsHandler != nil {
		managedStats := managedGroup.Group("/stats")
		managedStats.GET("/overview", deps.StatsHandler.Overview)
		managedStats.GET("/trends", deps.StatsHandler.Trends)
		managedStats.GET("/top-products", deps.StatsHandler.TopProducts)
	}
	if deps.StoreHandler != nil {
		managedStore := managedGroup.Group("/store")
		managedStore.GET("", deps.StoreHandler.GetManaged)
		managedStore.PUT("", deps.StoreHandler.Update)
	}
	if deps.AIHandler != nil {
		managedGroup.POST("/ai/chat", deps.AIHandler.ChatMerchant)
	}

	return r
}
