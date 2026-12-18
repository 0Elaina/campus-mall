package account

import (
	"context"
	"strings"

	"gorm.io/gorm"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// ListFilter 定义账号分页列表筛选条件。
type ListFilter struct {
	AccountType pkgauth.AccountType
	Keyword     string
	Status      Status
	Page        pagination.Query
}

// Repo 封装 user_accounts 表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

// WithTx 返回绑定指定事务连接的仓储副本。
func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) Create(ctx context.Context, account *UserAccount) error {
	return r.db.WithContext(ctx).Create(account).Error
}

func (r *Repo) FindByID(ctx context.Context, id int64) (*UserAccount, error) {
	var account UserAccount
	if err := r.db.WithContext(ctx).First(&account, id).Error; err != nil {
		return nil, err
	}
	return &account, nil
}

func (r *Repo) FindByUsername(ctx context.Context, username string) (*UserAccount, error) {
	var account UserAccount
	if err := r.db.WithContext(ctx).Where("username = ?", username).First(&account).Error; err != nil {
		return nil, err
	}
	return &account, nil
}

func (r *Repo) ExistsByAccountType(ctx context.Context, accountType pkgauth.AccountType) (bool, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("account_type = ?", accountType).
		Limit(1).
		Count(&count).Error; err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *Repo) UpdateNickname(ctx context.Context, id int64, nickname string) error {
	return r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id = ?", id).
		Update("nickname", nickname).Error
}

func (r *Repo) UpdateAvatarPath(ctx context.Context, id int64, avatarPath string) error {
	return r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id = ?", id).
		Update("avatar_path", avatarPath).Error
}

func (r *Repo) UpdatePasswordHash(ctx context.Context, id int64, passwordHash string) error {
	return r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id = ?", id).
		Update("password_hash", passwordHash).Error
}

// UpdatePasswordHashIfMatch 在原密码哈希匹配且账号处于启用状态时条件更新密码，防止并发覆写。
func (r *Repo) UpdatePasswordHashIfMatch(ctx context.Context, id int64, oldPasswordHash, newPasswordHash string) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id = ? AND password_hash = ? AND status = ?", id, oldPasswordHash, StatusActive).
		Update("password_hash", newPasswordHash)
	return res.RowsAffected == 1, res.Error
}

// List 按端类型、关键字与状态分页查询账号，按 ID 倒序返回。
func (r *Repo) List(ctx context.Context, filter ListFilter) ([]UserAccount, int64, error) {
	query := r.db.WithContext(ctx).Model(&UserAccount{}).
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
		return []UserAccount{}, 0, nil
	}

	var accounts []UserAccount
	if err := query.Order("id DESC").Scopes(pagination.Scope(filter.Page)).Find(&accounts).Error; err != nil {
		return nil, 0, err
	}
	return accounts, total, nil
}

// FindIDsByAccountType 查询给定 ID 集合中归属指定端类型的有效 ID。
func (r *Repo) FindIDsByAccountType(ctx context.Context, ids []int64, accountType pkgauth.AccountType) ([]int64, error) {
	var found []int64
	err := r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id IN ? AND account_type = ?", ids, accountType).
		Pluck("id", &found).Error
	return found, err
}

// BatchUpdateStatus 批量更新指定端类型账号的状态。
func (r *Repo) BatchUpdateStatus(ctx context.Context, ids []int64, accountType pkgauth.AccountType, status Status) (int64, error) {
	res := r.db.WithContext(ctx).
		Model(&UserAccount{}).
		Where("id IN ? AND account_type = ?", ids, accountType).
		Update("status", status)
	return res.RowsAffected, res.Error
}

func escapeLike(raw string) string {
	replacer := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return replacer.Replace(raw)
}
