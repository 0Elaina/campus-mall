package address

import "time"

// Address 对应 user_addresses 表，存储 C 端用户校园收货地址。
type Address struct {
	ID            int64     `gorm:"column:id;primaryKey;autoIncrement"`
	AccountID     int64     `gorm:"column:account_id;not null"`
	RecipientName string    `gorm:"column:recipient_name;not null"`
	Phone         string    `gorm:"column:phone;not null"`
	Building      string    `gorm:"column:building;not null"`
	Room          string    `gorm:"column:room;not null"`
	IsDefault     bool      `gorm:"column:is_default;not null"`
	CreatedAt     time.Time `gorm:"column:created_at;not null"`
	UpdatedAt     time.Time `gorm:"column:updated_at;not null"`
}

func (Address) TableName() string {
	return "user_addresses"
}
