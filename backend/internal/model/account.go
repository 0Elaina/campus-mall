package model

import (
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// AccountStatus 表示账号可用状态。
type AccountStatus string

const (
	AccountStatusActive   AccountStatus = "ACTIVE"
	AccountStatusDisabled AccountStatus = "DISABLED"
)

// UserAccount 对应 user_accounts 表，存储 C 端与 B 端账号信息。
// AvatarPath 统一存储相对路径（例如 /uploads/avatars/...）。
type UserAccount struct {
	ID           int64            `gorm:"column:id;primaryKey;autoIncrement"`
	Username     string           `gorm:"column:username;uniqueIndex;not null"`
	PasswordHash string           `gorm:"column:password_hash;not null"`
	Nickname     string           `gorm:"column:nickname;not null"`
	AvatarPath   string           `gorm:"column:avatar_path;not null"`
	AccountType  auth.AccountType `gorm:"column:account_type;not null"`
	Role         auth.Role        `gorm:"column:role;not null"`
	Status       AccountStatus    `gorm:"column:status;not null"`
	CreatedAt    time.Time        `gorm:"column:created_at;not null"`
	UpdatedAt    time.Time        `gorm:"column:updated_at;not null"`
}

func (UserAccount) TableName() string {
	return "user_accounts"
}

// IsActive 判断账号当前是否处于启用状态。
func (a *UserAccount) IsActive() bool {
	return a.Status == AccountStatusActive
}
