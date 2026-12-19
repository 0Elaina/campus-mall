package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/database"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
	"github.com/0Elaina/campus-mall/backend/migrations"
)

func main() {
	configPath := flag.String("config", config.DefaultConfigPath, "配置文件路径")
	reset := flag.Bool("reset", false, "清空当前数据库全部业务数据及 C 端账号(含自行创建的数据, 保留 B 端管理账号)后重新灌入")
	flag.Parse()

	if err := run(*configPath, *reset); err != nil {
		fmt.Fprintf(os.Stderr, "演示数据灌入失败: %v\n", err)
		os.Exit(1)
	}
}

func run(configPath string, reset bool) error {
	cfg, err := config.Load(configPath)
	if err != nil {
		return fmt.Errorf("加载配置失败: %w", err)
	}
	if reset && strings.EqualFold(strings.TrimSpace(cfg.Server.Mode), "release") {
		return fmt.Errorf("release 模式下禁止执行 --reset")
	}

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

	ctx := context.Background()
	if !reset {
		seeded, err := isDemoSeeded(ctx, db)
		if err != nil {
			return fmt.Errorf("检查演示数据状态失败: %w", err)
		}
		if seeded {
			fmt.Println("检测到已存在演示数据, 跳过灌入(如需清空重灌请使用 -reset)")
			return nil
		}
		if err := checkSeedConflicts(ctx, db); err != nil {
			return err
		}
	}

	coverURLs, coverCreated, err := ensureSeedCovers(cfg.Upload, demoProducts, reset)
	if err != nil {
		return fmt.Errorf("生成演示商品封面失败: %w", err)
	}

	var (
		catCreated   int
		prodCreated  int
		userCreated  int
		orderCreated int
	)
	now := timex.NowUTC()
	err = db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if reset {
			if err := resetDemoData(ctx, tx); err != nil {
				return err
			}
		} else {
			seeded, err := isDemoSeeded(ctx, tx)
			if err != nil {
				return fmt.Errorf("检查演示数据状态失败: %w", err)
			}
			if seeded {
				return nil
			}
			if err := checkSeedConflicts(ctx, tx); err != nil {
				return err
			}
		}
		if err := seedStoreDefaults(ctx, tx); err != nil {
			return err
		}
		products, cc, pc, err := seedCatalog(ctx, tx, coverURLs)
		if err != nil {
			return err
		}
		users, uc, err := seedUsers(ctx, tx, now)
		if err != nil {
			return err
		}
		oc, err := seedOrdersAndWallets(ctx, tx, users, products, now)
		if err != nil {
			return err
		}
		catCreated, prodCreated, userCreated, orderCreated = cc, pc, uc, oc
		return nil
	})
	if err != nil {
		return err
	}

	fmt.Printf(
		"演示数据灌入完成: 新增分类 %d 个, 新增商品 %d 个, 新生成封面 %d 张, 新增用户 %d 个, 新增订单 %d 笔\n",
		catCreated, prodCreated, coverCreated, userCreated, orderCreated,
	)
	return nil
}
