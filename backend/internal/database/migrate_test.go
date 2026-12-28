package database_test

import (
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/pressly/goose/v3"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/database"
	"github.com/0Elaina/campus-mall/backend/migrations"
)

func TestOAuthIdentityMigrationPreservesLegacyAccountsAndRejectsDown(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "migration-test.db")
	db, closeDB, err := database.Open(config.DatabaseConfig{Path: dbPath})
	if err != nil {
		t.Fatalf("打开测试数据库失败: %v", err)
	}
	t.Cleanup(func() {
		if err := closeDB(); err != nil {
			t.Errorf("关闭测试数据库失败: %v", err)
		}
	})
	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("获取底层数据库连接失败: %v", err)
	}
	goose.SetBaseFS(migrations.FS)
	goose.SetDialect("sqlite3")
	goose.SetLogger(goose.NopLogger())
	if err := goose.UpTo(sqlDB, "sql", 7); err != nil {
		t.Fatalf("迁移到旧版本失败: %v", err)
	}

	now := time.Now().UTC()
	res, err := sqlDB.Exec(
		`INSERT INTO user_accounts (username, password_hash, nickname, avatar_path, account_type, role, status, created_at, updated_at)
		 VALUES (?, ?, ?, '', 'USER', 'USER', 'ACTIVE', ?, ?)`,
		"legacy_user", "legacy-hash", "旧账号", now, now,
	)
	if err != nil {
		t.Fatalf("写入旧版账号失败: %v", err)
	}
	legacyID, _ := res.LastInsertId()
	if _, err := sqlDB.Exec(
		`INSERT INTO auth_sessions (account_id, refresh_token_id, expires_at, created_at, updated_at)
		 VALUES (?, ?, ?, ?, ?)`,
		legacyID, "legacy-refresh-jti", now.Add(time.Hour), now, now,
	); err != nil {
		t.Fatalf("写入旧版会话失败: %v", err)
	}

	if err := goose.UpTo(sqlDB, "sql", 8); err != nil {
		t.Fatalf("执行 OAuth 身份迁移失败: %v", err)
	}
	var version int64
	if err := sqlDB.QueryRow(`SELECT MAX(version_id) FROM goose_db_version`).Scan(&version); err != nil {
		t.Fatalf("读取迁移版本失败: %v", err)
	}
	if version != 8 {
		t.Fatalf("迁移版本不符: %d", version)
	}

	var storedHash string
	if err := sqlDB.QueryRow(`SELECT password_hash FROM user_accounts WHERE id = ?`, legacyID).Scan(&storedHash); err != nil {
		t.Fatalf("查询旧账号密码哈希失败: %v", err)
	}
	if storedHash != "legacy-hash" {
		t.Fatalf("旧账号密码哈希未保留: %q", storedHash)
	}
	var notNull int
	if err := sqlDB.QueryRow(`SELECT "notnull" FROM pragma_table_info('user_accounts') WHERE name = 'password_hash'`).Scan(&notNull); err != nil {
		t.Fatalf("查询 password_hash 可空属性失败: %v", err)
	}
	if notNull != 0 {
		t.Fatalf("password_hash 应允许为空: notnull=%d", notNull)
	}
	if _, err := sqlDB.Exec(
		`INSERT INTO user_accounts (username, password_hash, nickname, avatar_path, account_type, role, status, created_at, updated_at)
		 VALUES (?, NULL, ?, '', 'USER', 'USER', 'ACTIVE', ?, ?)`,
		"user_oauth0000000000", "纯 OAuth 账号", now, now,
	); err != nil {
		t.Fatalf("插入纯 OAuth 账号失败: %v", err)
	}
	rows, err := sqlDB.Query(`PRAGMA foreign_key_check`)
	if err != nil {
		t.Fatalf("外键检查失败: %v", err)
	}
	defer rows.Close()
	if rows.Next() {
		t.Fatal("迁移后存在外键违规")
	}

	if _, err := sqlDB.Exec(`DELETE FROM user_accounts WHERE id = ?`, legacyID); err != nil {
		t.Fatalf("删除旧账号失败: %v", err)
	}
	var sessionCount int
	if err := sqlDB.QueryRow(`SELECT COUNT(*) FROM auth_sessions WHERE account_id = ?`, legacyID).Scan(&sessionCount); err != nil {
		t.Fatalf("查询会话级联结果失败: %v", err)
	}
	if sessionCount != 0 {
		t.Fatalf("账号外键级联应保留, 剩余会话数: %d", sessionCount)
	}

	if err := goose.Down(sqlDB, "sql"); err == nil {
		t.Fatal("不可逆迁移的 Down 应明确失败")
	} else if !strings.Contains(err.Error(), "irreversible_migration_00008") {
		t.Fatalf("Down 失败原因不够明确: %v", err)
	}
	if err := sqlDB.QueryRow(`SELECT MAX(version_id) FROM goose_db_version`).Scan(&version); err != nil {
		t.Fatalf("读取回退失败后的迁移版本失败: %v", err)
	}
	if version != 8 {
		t.Fatalf("Down 失败后不应删除迁移版本: %d", version)
	}
}
