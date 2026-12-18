package repo

import (
	"context"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// AccountRepo 封装 user_accounts 表的数据访问。
type AccountRepo struct {
	db *gorm.DB
}

func NewAccountRepo(db *gorm.DB) *AccountRepo {
	return &AccountRepo{db: db}
}

// WithTx 返回绑定指定事务连接的仓储副本。
func (r *AccountRepo) WithTx(tx *gorm.DB) *AccountRepo {
	return &AccountRepo{db: tx}
}

func (r *AccountRepo) Create(ctx context.Context, account *model.UserAccount) error {
	return r.db.WithContext(ctx).Create(account).Error
}

func (r *AccountRepo) FindByID(ctx context.Context, id int64) (*model.UserAccount, error) {
	var account model.UserAccount
	if err := r.db.WithContext(ctx).First(&account, id).Error; err != nil {
		return nil, err
	}
	return &account, nil
}

func (r *AccountRepo) FindByUsername(ctx context.Context, username string) (*model.UserAccount, error) {
	var account model.UserAccount
	if err := r.db.WithContext(ctx).Where("username = ?", username).First(&account).Error; err != nil {
		return nil, err
	}
	return &account, nil
}

func (r *AccountRepo) ExistsByAccountType(ctx context.Context, accountType auth.AccountType) (bool, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("account_type = ?", accountType).
		Limit(1).
		Count(&count).Error; err != nil {
		return false, err
	}
	return count > 0, nil
}
