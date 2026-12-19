package store

import (
	"context"

	"gorm.io/gorm"
)

// Repo 封装 store_settings 单行配置表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) Get(ctx context.Context) (*Settings, error) {
	var s Settings
	if err := r.db.WithContext(ctx).First(&s, SettingsID).Error; err != nil {
		return nil, err
	}
	return &s, nil
}

// Update 全量更新店铺配置字段并由 GORM 同步回写 UpdatedAt。
func (r *Repo) Update(ctx context.Context, s *Settings) error {
	return r.db.WithContext(ctx).
		Model(s).
		Updates(map[string]any{
			"name":           s.Name,
			"status":         s.Status,
			"business_hours": s.BusinessHours,
			"pickup_address": s.PickupAddress,
			"contact_phone":  s.ContactPhone,
			"notice":         s.Notice,
		}).Error
}
