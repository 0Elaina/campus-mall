package main

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

func isDemoSeeded(ctx context.Context, db *gorm.DB) (bool, error) {
	txNos := make([]string, 0, len(demoRecharges))
	for _, r := range demoRecharges {
		txNos = append(txNos, r.TxNo)
	}
	var txCount int64
	if err := db.WithContext(ctx).Table("wallet_transactions").Where("tx_no IN ?", txNos).Count(&txCount).Error; err != nil {
		return false, err
	}
	if txCount > 0 {
		return true, nil
	}

	orderNos := make([]string, 0, len(demoOrders))
	for _, o := range demoOrders {
		orderNos = append(orderNos, o.OrderNo)
	}
	var orderCount int64
	if err := db.WithContext(ctx).Table("orders").Where("order_no IN ?", orderNos).Count(&orderCount).Error; err != nil {
		return false, err
	}
	return orderCount > 0, nil
}

func checkSeedConflicts(ctx context.Context, db *gorm.DB) error {
	usernames := make([]string, 0, len(demoUsers))
	for _, u := range demoUsers {
		usernames = append(usernames, u.Username)
	}
	var conflictUsers []string
	if err := db.WithContext(ctx).Table("user_accounts").Where("username IN ?", usernames).Pluck("username", &conflictUsers).Error; err != nil {
		return fmt.Errorf("校验演示用户名冲突失败: %w", err)
	}
	if len(conflictUsers) > 0 {
		return fmt.Errorf("检测到已有同名账号 %v, 终止灌入以避免污染业务数据(如需清空重灌请使用 -reset)", conflictUsers)
	}

	catNames := make([]string, 0, len(demoCategories))
	for _, c := range demoCategories {
		catNames = append(catNames, c.Name)
	}
	var conflictCats []string
	if err := db.WithContext(ctx).Table("categories").Where("name IN ?", catNames).Pluck("name", &conflictCats).Error; err != nil {
		return fmt.Errorf("校验演示分类冲突失败: %w", err)
	}
	if len(conflictCats) > 0 {
		return fmt.Errorf("检测到已有同名分类 %v, 终止灌入以避免污染业务数据(如需清空重灌请使用 -reset)", conflictCats)
	}

	prodNames := make([]string, 0, len(demoProducts))
	for _, p := range demoProducts {
		prodNames = append(prodNames, p.Name)
	}
	var conflictProds []string
	if err := db.WithContext(ctx).Table("products").Where("name IN ?", prodNames).Pluck("name", &conflictProds).Error; err != nil {
		return fmt.Errorf("校验演示商品冲突失败: %w", err)
	}
	if len(conflictProds) > 0 {
		return fmt.Errorf("检测到已有同名商品 %v, 终止灌入以避免污染业务数据(如需清空重灌请使用 -reset)", conflictProds)
	}
	return nil
}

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
