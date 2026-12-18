package database

import (
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/url"
	"os"
	"path/filepath"

	"github.com/glebarez/sqlite"
	"github.com/pressly/goose/v3"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

// Open 打开 SQLite 单连接池，开启 WAL、外键约束与 busy_timeout，并返回关闭函数。
func Open(cfg config.DatabaseConfig) (*gorm.DB, func() error, error) {
	dbPath := strx.DefaultIfBlank(cfg.Path, "")
	if dbPath == "" {
		return nil, nil, errors.New("数据库路径不能为空")
	}

	if dbPath != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(dbPath), 0o755); err != nil {
			return nil, nil, fmt.Errorf("创建数据库目录失败: %w", err)
		}
	}

	dsn := buildSQLiteDSN(dbPath)
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:         newSlogGormLogger(cfg.LogSQL),
		NowFunc:        timex.NowUTC,
		TranslateError: true,
	})
	if err != nil {
		return nil, nil, fmt.Errorf("打开 SQLite 数据库失败: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, nil, fmt.Errorf("获取底层 sql.DB 失败: %w", err)
	}

	// 单连接池串行化写入，避免 SQLite 并发写触发 SQLITE_BUSY。
	sqlDB.SetMaxOpenConns(1)
	sqlDB.SetMaxIdleConns(1)

	if err := sqlDB.Ping(); err != nil {
		_ = sqlDB.Close()
		return nil, nil, fmt.Errorf("检测 SQLite 连通性失败: %w", err)
	}

	return db, sqlDB.Close, nil
}

// Migrate 使用 goose 执行嵌入的 SQL 迁移脚本；尚无迁移文件时安全跳过。
func Migrate(db *gorm.DB, migrationsFS fs.FS, dir string) error {
	sqlDB, err := db.DB()
	if err != nil {
		return fmt.Errorf("获取底层 sql.DB 失败: %w", err)
	}

	dir = strx.DefaultIfBlank(dir, ".")

	goose.SetBaseFS(migrationsFS)
	goose.SetLogger(goose.NopLogger())
	if err := goose.SetDialect("sqlite3"); err != nil {
		return fmt.Errorf("设置 goose 方言失败: %w", err)
	}

	if err := goose.Up(sqlDB, dir); err != nil {
		if errors.Is(err, goose.ErrNoMigrationFiles) {
			slog.Info("未发现 SQL 迁移文件, 跳过迁移")
			return nil
		}
		return fmt.Errorf("执行 goose 迁移失败: %w", err)
	}

	slog.Info("数据库迁移执行完成")
	return nil
}

func buildSQLiteDSN(dbPath string) string {
	params := url.Values{}
	params.Add("_pragma", "foreign_keys(1)")
	params.Add("_pragma", "journal_mode(WAL)")
	params.Add("_pragma", "busy_timeout(5000)")
	params.Add("_pragma", "synchronous(NORMAL)")

	if dbPath == ":memory:" {
		return "file::memory:?" + params.Encode()
	}
	return filepath.ToSlash(dbPath) + "?" + params.Encode()
}
