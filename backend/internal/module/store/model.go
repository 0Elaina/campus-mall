package store

import "time"

// SettingsID 为单行店铺配置表固定主键。
const SettingsID int64 = 1

// Status 表示店铺营业状态。
type Status string

const (
	StatusOpen   Status = "OPEN"
	StatusClosed Status = "CLOSED"
)

// Settings 对应 store_settings 单行表，存储店铺基础信息、营业状态与置顶公告。
type Settings struct {
	ID            int64     `gorm:"column:id;primaryKey"`
	Name          string    `gorm:"column:name;not null"`
	Status        Status    `gorm:"column:status;not null"`
	BusinessHours string    `gorm:"column:business_hours;not null"`
	PickupAddress string    `gorm:"column:pickup_address;not null"`
	ContactPhone  string    `gorm:"column:contact_phone;not null"`
	Notice        string    `gorm:"column:notice;not null"`
	UpdatedAt     time.Time `gorm:"column:updated_at;not null"`
}

func (Settings) TableName() string {
	return "store_settings"
}

// IsOpen 判断店铺当前是否处于营业状态。
func (s *Settings) IsOpen() bool {
	return s.Status == StatusOpen
}
