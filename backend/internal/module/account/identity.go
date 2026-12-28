package account

import (
	"context"
	"time"

	"gorm.io/gorm"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// Identity 对应 account_identities 表，记录第三方身份与本地账号的显式绑定关系。
type Identity struct {
	ID             int64              `gorm:"column:id;primaryKey;autoIncrement"`
	AccountID      int64              `gorm:"column:account_id;not null"`
	Provider       pkgauth.AuthMethod `gorm:"column:provider;not null"`
	ProviderUserID string             `gorm:"column:provider_user_id;not null"`
	CreatedAt      time.Time          `gorm:"column:created_at;not null"`
	UpdatedAt      time.Time          `gorm:"column:updated_at;not null"`
}

func (Identity) TableName() string {
	return "account_identities"
}

// IdentityRepo 封装 account_identities 表的数据访问。
type IdentityRepo struct {
	db *gorm.DB
}

func NewIdentityRepo(db *gorm.DB) *IdentityRepo {
	return &IdentityRepo{db: db}
}

// WithTx 返回绑定指定事务连接的仓储副本。
func (r *IdentityRepo) WithTx(tx *gorm.DB) *IdentityRepo {
	return &IdentityRepo{db: tx}
}

func (r *IdentityRepo) Create(ctx context.Context, identity *Identity) error {
	return r.db.WithContext(ctx).Create(identity).Error
}

func (r *IdentityRepo) FindByProviderSubject(ctx context.Context, provider pkgauth.AuthMethod, subject string) (*Identity, error) {
	var identity Identity
	if err := r.db.WithContext(ctx).
		Where("provider = ? AND provider_user_id = ?", provider, subject).
		First(&identity).Error; err != nil {
		return nil, err
	}
	return &identity, nil
}

func (r *IdentityRepo) FindByAccountAndProvider(ctx context.Context, accountID int64, provider pkgauth.AuthMethod) (*Identity, error) {
	var identity Identity
	if err := r.db.WithContext(ctx).
		Where("account_id = ? AND provider = ?", accountID, provider).
		First(&identity).Error; err != nil {
		return nil, err
	}
	return &identity, nil
}

// ListByAccountID 查询账号已绑定的全部第三方身份。
func (r *IdentityRepo) ListByAccountID(ctx context.Context, accountID int64) ([]Identity, error) {
	var identities []Identity
	err := r.db.WithContext(ctx).
		Where("account_id = ?", accountID).
		Order("id ASC").
		Find(&identities).Error
	return identities, err
}

// ListByAccountIDs 批量查询多个账号的第三方身份，供列表场景一次性装配登录方式。
func (r *IdentityRepo) ListByAccountIDs(ctx context.Context, accountIDs []int64) ([]Identity, error) {
	if len(accountIDs) == 0 {
		return []Identity{}, nil
	}
	var identities []Identity
	err := r.db.WithContext(ctx).
		Where("account_id IN ?", accountIDs).
		Order("id ASC").
		Find(&identities).Error
	return identities, err
}

// DeleteByAccountAndProvider 删除账号指定提供方的绑定关系，返回是否实际删除了记录。
func (r *IdentityRepo) DeleteByAccountAndProvider(ctx context.Context, accountID int64, provider pkgauth.AuthMethod) (bool, error) {
	res := r.db.WithContext(ctx).
		Where("account_id = ? AND provider = ?", accountID, provider).
		Delete(&Identity{})
	return res.RowsAffected > 0, res.Error
}
