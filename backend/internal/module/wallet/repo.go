package wallet

import (
	"context"
	"math"
	"strings"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// TxListFilter 定义账务流水分页筛选条件。
type TxListFilter struct {
	AccountID *int64
	BizType   BizType
	Direction Direction
	TxNo      string
	BizNo     string
	Page      pagination.Query
}

// Repo 封装 wallets 与 wallet_transactions 表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

// Ensure 幂等初始化指定账号的钱包记录并返回最新实体。
func (r *Repo) Ensure(ctx context.Context, accountID int64) (*Wallet, error) {
	w := Wallet{
		AccountID:    accountID,
		BalanceCents: 0,
	}
	if err := r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "account_id"}},
			DoNothing: true,
		}).
		Create(&w).Error; err != nil {
		return nil, err
	}
	return r.FindByAccountID(ctx, accountID)
}

func (r *Repo) FindByAccountID(ctx context.Context, accountID int64) (*Wallet, error) {
	var w Wallet
	if err := r.db.WithContext(ctx).Where("account_id = ?", accountID).First(&w).Error; err != nil {
		return nil, err
	}
	return &w, nil
}

// Credit 原子增加钱包余额（SQL 条件防 int64 溢出），并回查更新后的钱包状态。
func (r *Repo) Credit(ctx context.Context, w *Wallet, amountCents int64) (*Wallet, bool, error) {
	maxAllowed := math.MaxInt64 - amountCents
	res := r.db.WithContext(ctx).
		Model(w).
		Where("balance_cents <= ?", maxAllowed).
		Update("balance_cents", gorm.Expr("balance_cents + ?", amountCents))
	if res.Error != nil {
		return nil, false, res.Error
	}
	if res.RowsAffected != 1 {
		return nil, false, nil
	}
	latest, err := r.FindByAccountID(ctx, w.AccountID)
	if err != nil {
		return nil, false, err
	}
	return latest, true, nil
}

// Debit 原子扣减钱包余额（SQL 条件校验余额充足），并回查更新后的钱包状态。
func (r *Repo) Debit(ctx context.Context, w *Wallet, amountCents int64) (*Wallet, bool, error) {
	res := r.db.WithContext(ctx).
		Model(w).
		Where("balance_cents >= ?", amountCents).
		Update("balance_cents", gorm.Expr("balance_cents - ?", amountCents))
	if res.Error != nil {
		return nil, false, res.Error
	}
	if res.RowsAffected != 1 {
		return nil, false, nil
	}
	latest, err := r.FindByAccountID(ctx, w.AccountID)
	if err != nil {
		return nil, false, err
	}
	return latest, true, nil
}

func (r *Repo) CreateTransaction(ctx context.Context, txRecord *Transaction) error {
	return r.db.WithContext(ctx).Create(txRecord).Error
}

func (r *Repo) FindTransactionByIdempotency(ctx context.Context, accountID int64, bizType BizType, key string) (*Transaction, error) {
	var record Transaction
	err := r.db.WithContext(ctx).
		Where("account_id = ? AND biz_type = ? AND idempotency_key = ?", accountID, bizType, key).
		First(&record).Error
	if err != nil {
		return nil, err
	}
	return &record, nil
}

func (r *Repo) FindTransactionByBiz(ctx context.Context, bizType BizType, bizNo string) (*Transaction, error) {
	var record Transaction
	err := r.db.WithContext(ctx).
		Where("biz_type = ? AND biz_no = ?", bizType, bizNo).
		First(&record).Error
	if err != nil {
		return nil, err
	}
	return &record, nil
}

// ListTransactions 按条件分页查询不可变账务流水，按 ID 倒序返回。
func (r *Repo) ListTransactions(ctx context.Context, filter TxListFilter) ([]Transaction, int64, error) {
	query := r.db.WithContext(ctx).Model(&Transaction{})

	if filter.AccountID != nil {
		query = query.Where("account_id = ?", *filter.AccountID)
	}
	if filter.BizType != "" {
		query = query.Where("biz_type = ?", filter.BizType)
	}
	if filter.Direction != "" {
		query = query.Where("direction = ?", filter.Direction)
	}
	if strx.HasText(filter.TxNo) {
		query = query.Where("tx_no = ?", strings.TrimSpace(filter.TxNo))
	}
	if strx.HasText(filter.BizNo) {
		query = query.Where("biz_no = ?", strings.TrimSpace(filter.BizNo))
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return []Transaction{}, 0, nil
	}

	var items []Transaction
	if err := query.Order("id DESC").Scopes(pagination.Scope(filter.Page)).Find(&items).Error; err != nil {
		return nil, 0, err
	}
	return items, total, nil
}
