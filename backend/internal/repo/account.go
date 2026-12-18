package repo

import (
	"context"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// AccountListFilter 定义账号分页列表筛选条件。
type AccountListFilter struct {
	AccountType auth.AccountType
	Keyword     string
	Status      model.AccountStatus
	Page        pagination.Query
}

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

func (r *AccountRepo) UpdateNickname(ctx context.Context, id int64, nickname string) error {
	return r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("id = ?", id).
		Update("nickname", nickname).Error
}

func (r *AccountRepo) UpdateAvatarPath(ctx context.Context, id int64, avatarPath string) error {
	return r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("id = ?", id).
		Update("avatar_path", avatarPath).Error
}

func (r *AccountRepo) UpdatePasswordHash(ctx context.Context, id int64, passwordHash string) error {
	return r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("id = ?", id).
		Update("password_hash", passwordHash).Error
}

// List 按端类型、关键字与状态分页查询账号，按 ID 倒序返回。
func (r *AccountRepo) List(ctx context.Context, filter AccountListFilter) ([]model.UserAccount, int64, error) {
	query := r.db.WithContext(ctx).Model(&model.UserAccount{}).
		Where("account_type = ?", filter.AccountType)

	if filter.Status != "" {
		query = query.Where("status = ?", filter.Status)
	}
	if strx.HasText(filter.Keyword) {
		pattern := "%" + escapeLike(strings.ToLower(strings.TrimSpace(filter.Keyword))) + "%"
		query = query.Where(`LOWER(username) LIKE ? ESCAPE '\' OR LOWER(nickname) LIKE ? ESCAPE '\'`, pattern, pattern)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return []model.UserAccount{}, 0, nil
	}

	var accounts []model.UserAccount
	if err := query.Order("id DESC").Scopes(pagination.Scope(filter.Page)).Find(&accounts).Error; err != nil {
		return nil, 0, err
	}
	return accounts, total, nil
}

// FindIDsByAccountType 查询给定 ID 集合中归属指定端类型的有效 ID。
func (r *AccountRepo) FindIDsByAccountType(ctx context.Context, ids []int64, accountType auth.AccountType) ([]int64, error) {
	var found []int64
	err := r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("id IN ? AND account_type = ?", ids, accountType).
		Pluck("id", &found).Error
	return found, err
}

// BatchUpdateStatus 批量更新指定端类型账号的状态。
func (r *AccountRepo) BatchUpdateStatus(ctx context.Context, ids []int64, accountType auth.AccountType, status model.AccountStatus) (int64, error) {
	res := r.db.WithContext(ctx).
		Model(&model.UserAccount{}).
		Where("id IN ? AND account_type = ?", ids, accountType).
		Update("status", status)
	return res.RowsAffected, res.Error
}

func escapeLike(raw string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(raw)
}
