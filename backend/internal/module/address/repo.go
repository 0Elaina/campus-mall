package address

import (
	"context"

	"gorm.io/gorm"
)

// Repo 封装 user_addresses 表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) Create(ctx context.Context, addr *Address) error {
	return r.db.WithContext(ctx).Create(addr).Error
}

func (r *Repo) Update(ctx context.Context, addr *Address) error {
	return r.db.WithContext(ctx).
		Model(addr).
		Updates(map[string]any{
			"recipient_name": addr.RecipientName,
			"phone":          addr.Phone,
			"building":       addr.Building,
			"room":           addr.Room,
			"is_default":     addr.IsDefault,
		}).Error
}

func (r *Repo) Delete(ctx context.Context, accountID, id int64) (bool, error) {
	res := r.db.WithContext(ctx).
		Where("account_id = ? AND id = ?", accountID, id).
		Delete(&Address{})
	return res.RowsAffected == 1, res.Error
}

func (r *Repo) FindByAccountAndID(ctx context.Context, accountID, id int64) (*Address, error) {
	var addr Address
	err := r.db.WithContext(ctx).
		Where("account_id = ? AND id = ?", accountID, id).
		First(&addr).Error
	if err != nil {
		return nil, err
	}
	return &addr, nil
}

// FindLatestOther 查询指定账号除 excludeID 外的最新一条地址，用于默认地址删除或取消时的顺延。
func (r *Repo) FindLatestOther(ctx context.Context, accountID, excludeID int64) (*Address, error) {
	var addr Address
	err := r.db.WithContext(ctx).
		Where("account_id = ? AND id <> ?", accountID, excludeID).
		Order("id DESC").
		First(&addr).Error
	if err != nil {
		return nil, err
	}
	return &addr, nil
}

func (r *Repo) CountByAccount(ctx context.Context, accountID int64) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&Address{}).
		Where("account_id = ?", accountID).
		Count(&count).Error
	return count, err
}

func (r *Repo) ClearDefault(ctx context.Context, accountID int64) error {
	return r.db.WithContext(ctx).
		Model(&Address{}).
		Where("account_id = ? AND is_default = ?", accountID, true).
		Update("is_default", false).Error
}

func (r *Repo) SetDefault(ctx context.Context, addr *Address, isDefault bool) error {
	return r.db.WithContext(ctx).
		Model(addr).
		Update("is_default", isDefault).Error
}

// ListByAccount 查询指定账号的全部地址，默认地址置顶，其余按 ID 倒序。
func (r *Repo) ListByAccount(ctx context.Context, accountID int64) ([]Address, error) {
	var items []Address
	err := r.db.WithContext(ctx).
		Where("account_id = ?", accountID).
		Order("is_default DESC, id DESC").
		Find(&items).Error
	if err != nil {
		return nil, err
	}
	if items == nil {
		items = []Address{}
	}
	return items, nil
}
