package order

import (
	"context"
	"errors"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// ListFilter 定义订单分页筛选条件。
type ListFilter struct {
	AccountID       *int64
	Status          Status
	FulfillmentType FulfillmentType
	OrderNo         string
	Page            pagination.Query
}

// Repo 封装 orders 与 order_items 表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) Create(ctx context.Context, o *Order, items []OrderItem) error {
	if err := r.db.WithContext(ctx).Create(o).Error; err != nil {
		return err
	}
	for i := range items {
		items[i].OrderID = o.ID
	}
	if len(items) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).Create(&items).Error
}

func (r *Repo) FindByOrderNo(ctx context.Context, orderNo string) (*Order, error) {
	var o Order
	if err := r.db.WithContext(ctx).Where("order_no = ?", orderNo).First(&o).Error; err != nil {
		return nil, err
	}
	return &o, nil
}

func (r *Repo) FindByAccountAndOrderNo(ctx context.Context, accountID int64, orderNo string) (*Order, error) {
	var o Order
	if err := r.db.WithContext(ctx).Where("account_id = ? AND order_no = ?", accountID, orderNo).First(&o).Error; err != nil {
		return nil, err
	}
	return &o, nil
}

func (r *Repo) FindByIdempotency(ctx context.Context, accountID int64, key string) (*Order, error) {
	var o Order
	if err := r.db.WithContext(ctx).Where("account_id = ? AND idempotency_key = ?", accountID, key).First(&o).Error; err != nil {
		return nil, err
	}
	return &o, nil
}

func (r *Repo) FindByPayIdempotency(ctx context.Context, accountID int64, key string) (*Order, error) {
	var o Order
	if err := r.db.WithContext(ctx).Where("account_id = ? AND pay_idempotency_key = ?", accountID, key).First(&o).Error; err != nil {
		return nil, err
	}
	return &o, nil
}

func (r *Repo) FindByOrderNos(ctx context.Context, orderNos []string) ([]Order, error) {
	if len(orderNos) == 0 {
		return []Order{}, nil
	}
	var orders []Order
	if err := r.db.WithContext(ctx).Where("order_no IN ?", orderNos).Find(&orders).Error; err != nil {
		return nil, err
	}
	return orders, nil
}

func (r *Repo) ListItemsByOrderID(ctx context.Context, orderID int64) ([]OrderItem, error) {
	var items []OrderItem
	if err := r.db.WithContext(ctx).
		Where("order_id = ?", orderID).
		Order("id ASC").
		Find(&items).Error; err != nil {
		return nil, err
	}
	if items == nil {
		items = []OrderItem{}
	}
	return items, nil
}

// ListItemsByOrderIDs 批量查询多笔订单的明细并按 order_id 分组，避免列表查询 N+1。
func (r *Repo) ListItemsByOrderIDs(ctx context.Context, orderIDs []int64) (map[int64][]OrderItem, error) {
	grouped := make(map[int64][]OrderItem, len(orderIDs))
	if len(orderIDs) == 0 {
		return grouped, nil
	}

	var items []OrderItem
	if err := r.db.WithContext(ctx).
		Where("order_id IN ?", orderIDs).
		Order("order_id ASC, id ASC").
		Find(&items).Error; err != nil {
		return nil, err
	}
	for _, item := range items {
		grouped[item.OrderID] = append(grouped[item.OrderID], item)
	}
	return grouped, nil
}

func (r *Repo) List(ctx context.Context, filter ListFilter) ([]Order, int64, error) {
	query := r.db.WithContext(ctx).Model(&Order{})

	if filter.AccountID != nil {
		query = query.Where("account_id = ?", *filter.AccountID)
	}
	if filter.Status != "" {
		query = query.Where("status = ?", filter.Status)
	}
	if filter.FulfillmentType != "" {
		query = query.Where("fulfillment_type = ?", filter.FulfillmentType)
	}
	if strx.HasText(filter.OrderNo) {
		query = query.Where("order_no = ?", strings.TrimSpace(filter.OrderNo))
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return []Order{}, 0, nil
	}

	var orders []Order
	if err := query.Order("id DESC").Scopes(pagination.Scope(filter.Page)).Find(&orders).Error; err != nil {
		return nil, 0, err
	}
	return orders, total, nil
}

func (r *Repo) MarkPaid(ctx context.Context, o *Order, payIdempotencyKey string, paidAt, autoCompleteAt time.Time) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(o).
		Where("status = ?", StatusPendingPayment).
		Updates(map[string]any{
			"status":              StatusPaid,
			"pay_idempotency_key": payIdempotencyKey,
			"paid_at":             paidAt,
			"auto_complete_at":    autoCompleteAt,
		})
	return res.RowsAffected == 1, res.Error
}

func (r *Repo) MarkCompleted(ctx context.Context, o *Order, completedAt time.Time) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(o).
		Where("status = ?", StatusPaid).
		Updates(map[string]any{
			"status":       StatusCompleted,
			"completed_at": completedAt,
		})
	return res.RowsAffected == 1, res.Error
}

func (r *Repo) BatchMarkCompletedByIDs(ctx context.Context, ids []int64, completedAt time.Time) (int64, error) {
	if len(ids) == 0 {
		return 0, nil
	}
	res := r.db.WithContext(ctx).
		Model(&Order{}).
		Where("id IN ? AND status = ?", ids, StatusPaid).
		Updates(map[string]any{
			"status":       StatusCompleted,
			"completed_at": completedAt,
			"updated_at":   completedAt,
		})
	return res.RowsAffected, res.Error
}

func (r *Repo) MarkCancelled(
	ctx context.Context,
	o *Order,
	expectedStatus Status,
	actor CancelActor,
	reason string,
	cancelledAt time.Time,
) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(o).
		Where("status = ?", expectedStatus).
		Updates(map[string]any{
			"status":        StatusCancelled,
			"cancelled_at":  cancelledAt,
			"cancel_actor":  actor,
			"cancel_reason": reason,
		})
	return res.RowsAffected == 1, res.Error
}

func (r *Repo) ListExpiredUnpaid(ctx context.Context, now time.Time, limit int) ([]Order, error) {
	var orders []Order
	err := r.db.WithContext(ctx).
		Where("status = ? AND pay_expires_at <= ?", StatusPendingPayment, now).
		Order("id ASC").
		Limit(limit).
		Find(&orders).Error
	return orders, err
}

func (r *Repo) FindDueAutoCompleteIDs(ctx context.Context, now time.Time, limit int) ([]int64, error) {
	var ids []int64
	err := r.db.WithContext(ctx).
		Model(&Order{}).
		Where("status = ? AND auto_complete_at IS NOT NULL AND auto_complete_at <= ?", StatusPaid, now).
		Order("id ASC").
		Limit(limit).
		Pluck("id", &ids).Error
	return ids, err
}

// IsCoverPathReferenced 判断给定商品封面相对路径是否仍被历史订单商品快照引用。
func (r *Repo) IsCoverPathReferenced(ctx context.Context, coverPath string) (bool, error) {
	if coverPath == "" {
		return false, nil
	}
	var id int64
	err := r.db.WithContext(ctx).
		Model(&OrderItem{}).
		Select("id").
		Where("cover_path = ?", coverPath).
		Limit(1).
		Take(&id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return true, nil
}
