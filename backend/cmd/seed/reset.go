package main

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

// resetDemoData 按外键依赖顺序清空业务演示表与 C 端账号，保留 B 端管理账号与会话。
func resetDemoData(ctx context.Context, tx *gorm.DB) error {
	tables := []string{
		"order_items",
		"orders",
		"cart_items",
		"wallet_transactions",
		"wallets",
		"user_addresses",
		"products",
		"categories",
	}
	for _, tbl := range tables {
		if err := tx.WithContext(ctx).Exec("DELETE FROM " + tbl).Error; err != nil {
			return fmt.Errorf("清空表 %s 失败: %w", tbl, err)
		}
	}

	if err := tx.WithContext(ctx).Exec(
		"DELETE FROM auth_sessions WHERE account_id IN (SELECT id FROM user_accounts WHERE account_type = ?)",
		pkgauth.AccountTypeUser,
	).Error; err != nil {
		return fmt.Errorf("清空 C 端会话失败: %w", err)
	}
	if err := tx.WithContext(ctx).Exec(
		"DELETE FROM user_accounts WHERE account_type = ?",
		pkgauth.AccountTypeUser,
	).Error; err != nil {
		return fmt.Errorf("清空 C 端账号失败: %w", err)
	}

	if err := tx.WithContext(ctx).
		Table("store_settings").
		Where("id = ?", store.SettingsID).
		Updates(map[string]any{
			"name":           "校园超市",
			"status":         store.StatusOpen,
			"business_hours": "08:00-23:00",
			"pickup_address": "",
			"contact_phone":  "",
			"notice":         "",
			"updated_at":     timex.NowUTC(),
		}).Error; err != nil {
		return fmt.Errorf("重置店铺设置失败: %w", err)
	}
	return nil
}
