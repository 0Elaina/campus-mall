package account

import (
	"time"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// Status 表示账号可用状态。
type Status string

const (
	StatusActive   Status = "ACTIVE"
	StatusDisabled Status = "DISABLED"
)

// UserAccount 对应 user_accounts 表，存储 C 端与 B 端账号信息。
// AvatarPath 统一存储相对路径（例如 /uploads/avatars/...）。
type UserAccount struct {
	ID           int64               `gorm:"column:id;primaryKey;autoIncrement"`
	Username     string              `gorm:"column:username;uniqueIndex;not null"`
	PasswordHash *string             `gorm:"column:password_hash"`
	Nickname     string              `gorm:"column:nickname;not null"`
	AvatarPath   string              `gorm:"column:avatar_path;not null"`
	AccountType  pkgauth.AccountType `gorm:"column:account_type;not null"`
	Role         pkgauth.Role        `gorm:"column:role;not null"`
	Status       Status              `gorm:"column:status;not null"`
	CreatedAt    time.Time           `gorm:"column:created_at;not null"`
	UpdatedAt    time.Time           `gorm:"column:updated_at;not null"`
}

func (UserAccount) TableName() string {
	return "user_accounts"
}

// IsActive 判断账号当前是否处于启用状态。
func (a *UserAccount) IsActive() bool {
	return a.Status == StatusActive
}

// HasPassword 判断账号是否设置了本地密码，纯第三方登录账号的密码哈希为 NULL。
func (a *UserAccount) HasPassword() bool {
	return a.PasswordHash != nil && *a.PasswordHash != ""
}
