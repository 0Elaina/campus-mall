package auth

import (
	"context"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
)

var _ account.SessionRevoker = (*SessionRepo)(nil)

// SessionRepo 封装 auth_sessions 表的数据访问。
type SessionRepo struct {
	db *gorm.DB
}

func NewSessionRepo(db *gorm.DB) *SessionRepo {
	return &SessionRepo{db: db}
}

// WithTx 返回绑定指定事务连接的仓储副本。
func (r *SessionRepo) WithTx(tx *gorm.DB) *SessionRepo {
	return &SessionRepo{db: tx}
}

func (r *SessionRepo) Create(ctx context.Context, session *Session) error {
	return r.db.WithContext(ctx).Create(session).Error
}

// Rotate 原地原子轮换有效会话的刷新令牌 jti 与过期时间，防止并发双刷或复用已吊销会话。
func (r *SessionRepo) Rotate(ctx context.Context, accountID int64, oldTokenID, newTokenID string, newExpiresAt, now time.Time) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(&Session{}).
		Where("account_id = ? AND refresh_token_id = ? AND revoked_at IS NULL AND expires_at > ?", accountID, oldTokenID, now).
		Updates(map[string]any{
			"refresh_token_id": newTokenID,
			"expires_at":       newExpiresAt,
			"updated_at":       now,
		})
	return res.RowsAffected == 1, res.Error
}

// Revoke 幂等吊销指定账号下对应 jti 的会话。
func (r *SessionRepo) Revoke(ctx context.Context, accountID int64, tokenID string, now time.Time) error {
	return r.db.WithContext(ctx).
		Model(&Session{}).
		Where("account_id = ? AND refresh_token_id = ? AND revoked_at IS NULL", accountID, tokenID).
		Updates(map[string]any{
			"revoked_at": now,
			"updated_at": now,
		}).Error
}

// RevokeByAccountIDs 批量吊销指定账号集合下的全部有效会话。
func (r *SessionRepo) RevokeByAccountIDs(ctx context.Context, accountIDs []int64, now time.Time) error {
	if len(accountIDs) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).
		Model(&Session{}).
		Where("account_id IN ? AND revoked_at IS NULL", accountIDs).
		Updates(map[string]any{
			"revoked_at": now,
			"updated_at": now,
		}).Error
}

// RevokeByAccountIDsTx 实现 account.SessionRevoker 接口，在指定事务内批量吊销会话。
func (r *SessionRepo) RevokeByAccountIDsTx(ctx context.Context, tx *gorm.DB, accountIDs []int64, now time.Time) error {
	return r.WithTx(tx).RevokeByAccountIDs(ctx, accountIDs, now)
}

// DeleteExpiredOrRevoked 批量清理已过期或吊销超过保留期的历史会话记录。
func (r *SessionRepo) DeleteExpiredOrRevoked(ctx context.Context, now, revokedBefore time.Time) (int64, error) {
	res := r.db.WithContext(ctx).
		Where("expires_at <= ? OR (revoked_at IS NOT NULL AND revoked_at <= ?)", now, revokedBefore).
		Delete(&Session{})
	return res.RowsAffected, res.Error
}
