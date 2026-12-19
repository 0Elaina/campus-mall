package main

import (
	"context"
	"fmt"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// seedStoreDefaults 仅在自提点、联系电话或公告为空时补齐示例文案，不覆盖已修改内容。
func seedStoreDefaults(ctx context.Context, tx *gorm.DB) error {
	var s store.Settings
	if err := tx.WithContext(ctx).First(&s, store.SettingsID).Error; err != nil {
		return fmt.Errorf("查询店铺设置失败: %w", err)
	}

	updates := map[string]any{}
	if strx.IsBlank(s.PickupAddress) {
		updates["pickup_address"] = "学生活动中心一楼北侧校园超市"
	}
	if strx.IsBlank(s.ContactPhone) {
		updates["contact_phone"] = "13800001000"
	}
	if strx.IsBlank(s.Notice) {
		updates["notice"] = "欢迎光临校园超市! 支持宿舍配送与到店自提, 模拟代币 1:1 结算"
	}
	if len(updates) == 0 {
		return nil
	}

	if err := tx.WithContext(ctx).Model(&s).Updates(updates).Error; err != nil {
		return fmt.Errorf("更新演示店铺信息失败: %w", err)
	}
	return nil
}
