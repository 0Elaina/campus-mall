package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/database"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/address"
	"github.com/0Elaina/campus-mall/backend/internal/module/ai"
	authmod "github.com/0Elaina/campus-mall/backend/internal/module/auth"
	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/stats"
	storemod "github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/logger"
	oauthpkg "github.com/0Elaina/campus-mall/backend/internal/pkg/oauth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/scheduler"
	"github.com/0Elaina/campus-mall/backend/internal/router"
	"github.com/0Elaina/campus-mall/backend/migrations"
)

const (
	readHeaderTimeout      = 10 * time.Second
	shutdownTimeout        = 5 * time.Second
	sessionCleanupInterval = time.Hour
	orderScanInterval      = time.Minute
)

// @title Campus Mall API
// @version 1.0
// @description 轻量级校园超市后端 API（模拟代币 1:1 RMB）
// @BasePath /api/v1
// @accept json
// @produce json
// @securityDefinitions.apikey BearerAuth
// @in header
// @name Authorization
// @description 填写 Bearer <access_token>
func main() {
	configPath := flag.String("config", config.DefaultConfigPath, "配置文件路径")
	flag.Parse()

	if err := run(*configPath); err != nil {
		fmt.Fprintf(os.Stderr, "服务启动失败: %v\n", err)
		os.Exit(1)
	}
}

func run(configPath string) error {
	cfg, err := config.Load(configPath)
	if err != nil {
		return fmt.Errorf("加载配置失败: %w", err)
	}

	_, closeLog, err := logger.Init(cfg.Log)
	if err != nil {
		return fmt.Errorf("初始化日志失败: %w", err)
	}
	defer func() {
		if err := closeLog(); err != nil {
			fmt.Fprintf(os.Stderr, "关闭日志失败: %v\n", err)
		}
	}()

	db, closeDB, err := database.Open(cfg.Database)
	if err != nil {
		return fmt.Errorf("打开数据库失败: %w", err)
	}
	defer func() {
		if err := closeDB(); err != nil {
			slog.Error("关闭数据库失败", "error", err)
		}
	}()

	if err := database.Migrate(db, migrations.FS, "sql"); err != nil {
		return fmt.Errorf("执行数据库迁移失败: %w", err)
	}

	store, err := filestore.NewLocalStore(cfg.Upload)
	if err != nil {
		return fmt.Errorf("初始化文件存储失败: %w", err)
	}

	tokens, err := pkgauth.NewTokenManager(cfg.Auth)
	if err != nil {
		return fmt.Errorf("初始化令牌管理器失败: %w", err)
	}

	accountRepo := account.NewRepo(db)
	identityRepo := account.NewIdentityRepo(db)
	sessionRepo := authmod.NewSessionRepo(db)
	accountSvc := account.NewService(db, accountRepo, identityRepo, sessionRepo, store)
	oauthRegistry, err := oauthpkg.NewRegistry(cfg.OAuth)
	if err != nil {
		return fmt.Errorf("初始化第三方登录失败: %w", err)
	}
	oauthFlows := authmod.NewOAuthFlowStore(cfg.OAuth.StateTTL, cfg.OAuth.ExchangeTTL)
	authSvc := authmod.NewService(db, accountRepo, identityRepo, sessionRepo, tokens, &authmod.OAuthDependencies{
		Config:     cfg.OAuth,
		Providers:  oauthRegistry,
		Flows:      oauthFlows,
		Identities: accountSvc,
	})
	if err := authSvc.EnsureSeedAccount(context.Background(), cfg.Seed, pkgauth.AccountTypeAdmin, pkgauth.RoleAdmin); err != nil {
		return fmt.Errorf("引导初始账号失败: %w", err)
	}

	orderRepo := order.NewRepo(db)

	categoryRepo := catalog.NewCategoryRepo(db)
	productRepo := catalog.NewProductRepo(db)
	categorySvc := catalog.NewCategoryService(db, categoryRepo)
	productSvc := catalog.NewProductService(db, productRepo, categoryRepo, store, orderRepo)

	walletRepo := wallet.NewRepo(db)
	walletSvc := wallet.NewService(db, walletRepo, accountRepo)

	cartRepo := cart.NewRepo(db)
	cartSvc := cart.NewService(db, cartRepo, accountRepo, productRepo)

	addressRepo := address.NewRepo(db)
	addressSvc := address.NewService(db, addressRepo, accountRepo)

	storeRepo := storemod.NewRepo(db)
	storeSvc := storemod.NewService(db, storeRepo)

	orderSvc := order.NewService(cfg.Order, db, orderRepo, accountRepo, productRepo, walletSvc, cartSvc, addressSvc, storeSvc)

	statsRepo := stats.NewRepo(db)
	statsSvc := stats.NewService(db, statsRepo)

	aiSvc := ai.NewService(cfg.AI, categorySvc, productSvc, storeSvc, orderSvc, walletSvc, statsSvc)

	engine := router.New(router.Deps{
		Server:          cfg.Server,
		DB:              db,
		Store:           store,
		Tokens:          tokens,
		AuthHandler:     authmod.NewHandler(authSvc),
		AccountHandler:  account.NewHandler(accountSvc),
		CategoryHandler: catalog.NewCategoryHandler(categorySvc),
		ProductHandler:  catalog.NewProductHandler(productSvc),
		WalletHandler:   wallet.NewHandler(walletSvc),
		CartHandler:     cart.NewHandler(cartSvc),
		AddressHandler:  address.NewHandler(addressSvc),
		OrderHandler:    order.NewHandler(orderSvc),
		StatsHandler:    stats.NewHandler(statsSvc),
		StoreHandler:    storemod.NewHandler(storeSvc),
		AIHandler:       ai.NewHandler(aiSvc, authSvc),
	})
	srv := &http.Server{
		Addr:              cfg.Server.Addr,
		Handler:           engine,
		ReadHeaderTimeout: readHeaderTimeout,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	jobs := scheduler.New()
	if err := jobs.Add(scheduler.Job{
		Name:     "cleanup_auth_sessions",
		Interval: sessionCleanupInterval,
		Run:      authSvc.CleanupSessions,
	}); err != nil {
		return fmt.Errorf("注册会话清理任务失败: %w", err)
	}
	if err := jobs.Add(scheduler.Job{
		Name:     "close_expired_orders",
		Interval: orderScanInterval,
		Run:      orderSvc.CloseExpiredOrders,
	}); err != nil {
		return fmt.Errorf("注册超时关单任务失败: %w", err)
	}
	if err := jobs.Add(scheduler.Job{
		Name:     "auto_complete_orders",
		Interval: orderScanInterval,
		Run:      orderSvc.AutoCompletePaidOrders,
	}); err != nil {
		return fmt.Errorf("注册自动完成订单任务失败: %w", err)
	}
	jobs.Start(ctx)
	defer jobs.Wait()

	errCh := make(chan error, 1)
	go func() {
		slog.Info("服务启动中", "addr", cfg.Server.Addr, "mode", cfg.Server.Mode)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		stop()
		if err != nil {
			return fmt.Errorf("HTTP 服务异常退出: %w", err)
		}
		return nil
	case <-ctx.Done():
		slog.Info("收到退出信号, 开始关闭服务")
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("优雅关闭服务失败: %w", err)
	}

	slog.Info("服务已安全停止")
	return nil
}
