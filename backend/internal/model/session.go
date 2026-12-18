package model

import "time"

// AuthSession 对应 auth_sessions 表，仅持久化刷新令牌的 jti 用于状态校验与吊销。
type AuthSession struct {
	ID             int64      `gorm:"column:id;primaryKey;autoIncrement"`
	AccountID      int64      `gorm:"column:account_id;not null"`
	RefreshTokenID string     `gorm:"column:refresh_token_id;uniqueIndex;not null"`
	ExpiresAt      time.Time  `gorm:"column:expires_at;not null"`
	RevokedAt      *time.Time `gorm:"column:revoked_at"`
	CreatedAt      time.Time  `gorm:"column:created_at;not null"`
	UpdatedAt      time.Time  `gorm:"column:updated_at;not null"`
}

func (AuthSession) TableName() string {
	return "auth_sessions"
}
