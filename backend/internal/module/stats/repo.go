package stats

import (
	"context"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// OrderSumRow 承载单个时间范围内的成交或退款聚合结果。
type OrderSumRow struct {
	Count       int64
	AmountCents int64
}

// DailyOrderRow 承载单个 UTC+8 自然日的成交或退款聚合结果。
type DailyOrderRow struct {
	Day         string
	Count       int64
	AmountCents int64
}

// DailyCountRow 承载单个 UTC+8 自然日的计数聚合结果。
type DailyCountRow struct {
	Day   string
	Count int64
}

// TopProductRow 承载热销商品排行查询行。
type TopProductRow struct {
	ProductID        int64
	Name             string
	CoverPath        string
	PriceCents       int64
	Stock            int
	Status           catalog.ProductStatus
	SalesCount       int64
	SalesAmountCents int64
}

// Repo 提供经营统计所需的只读 SQL 聚合查询。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) SumPaidOrders(ctx context.Context, start, end *time.Time) (OrderSumRow, error) {
	q := r.db.WithContext(ctx).
		Table("orders").
		Select("COUNT(*) AS count, COALESCE(SUM(total_amount_cents), 0) AS amount_cents").
		Where("paid_at IS NOT NULL")
	if start != nil && end != nil {
		q = q.Where("paid_at >= ? AND paid_at < ?", *start, *end)
	}
	var row OrderSumRow
	err := q.Scan(&row).Error
	return row, err
}

func (r *Repo) SumRefundOrders(ctx context.Context, start, end *time.Time) (OrderSumRow, error) {
	q := r.db.WithContext(ctx).
		Table("orders").
		Select("COUNT(*) AS count, COALESCE(SUM(total_amount_cents), 0) AS amount_cents").
		Where("status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL", order.StatusCancelled)
	if start != nil && end != nil {
		q = q.Where("cancelled_at >= ? AND cancelled_at < ?", *start, *end)
	}
	var row OrderSumRow
	err := q.Scan(&row).Error
	return row, err
}

func (r *Repo) CountOrdersByStatus(ctx context.Context, status order.Status) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Table("orders").
		Where("status = ?", status).
		Count(&count).Error
	return count, err
}

func (r *Repo) CountOnSaleProducts(ctx context.Context) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Table("products").
		Where("status = ?", catalog.ProductStatusOnSale).
		Count(&count).Error
	return count, err
}

func (r *Repo) CountLowStockProducts(ctx context.Context, threshold int) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Table("products").
		Where("stock <= ?", threshold).
		Count(&count).Error
	return count, err
}

func (r *Repo) CountCustomers(ctx context.Context) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Table("user_accounts").
		Where("account_type = ?", pkgauth.AccountTypeUser).
		Count(&count).Error
	return count, err
}

func (r *Repo) SumRechargeCents(ctx context.Context, start, end *time.Time) (int64, error) {
	q := r.db.WithContext(ctx).
		Table("wallet_transactions").
		Select("COALESCE(SUM(amount_cents), 0)").
		Where("biz_type = ?", wallet.BizTypeRecharge)
	if start != nil && end != nil {
		q = q.Where("created_at >= ? AND created_at < ?", *start, *end)
	}
	var total int64
	err := q.Scan(&total).Error
	return total, err
}

func (r *Repo) SumCustomerBalanceCents(ctx context.Context) (int64, error) {
	var total int64
	err := r.db.WithContext(ctx).
		Table("wallets").
		Select("COALESCE(SUM(balance_cents), 0)").
		Scan(&total).Error
	return total, err
}

func (r *Repo) ListDailyPaidOrders(ctx context.Context, start, end time.Time) ([]DailyOrderRow, error) {
	var rows []DailyOrderRow
	err := r.db.WithContext(ctx).
		Table("orders").
		Select("strftime('%Y-%m-%d', paid_at, '+8 hours') AS day, COUNT(*) AS count, COALESCE(SUM(total_amount_cents), 0) AS amount_cents").
		Where("paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ?", start, end).
		Group("day").
		Order("day ASC").
		Scan(&rows).Error
	return rows, err
}

func (r *Repo) ListDailyRefundOrders(ctx context.Context, start, end time.Time) ([]DailyOrderRow, error) {
	var rows []DailyOrderRow
	err := r.db.WithContext(ctx).
		Table("orders").
		Select("strftime('%Y-%m-%d', cancelled_at, '+8 hours') AS day, COUNT(*) AS count, COALESCE(SUM(total_amount_cents), 0) AS amount_cents").
		Where("status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL AND cancelled_at >= ? AND cancelled_at < ?", order.StatusCancelled, start, end).
		Group("day").
		Order("day ASC").
		Scan(&rows).Error
	return rows, err
}

func (r *Repo) ListDailyNewCustomers(ctx context.Context, start, end time.Time) ([]DailyCountRow, error) {
	var rows []DailyCountRow
	err := r.db.WithContext(ctx).
		Table("user_accounts").
		Select("strftime('%Y-%m-%d', created_at, '+8 hours') AS day, COUNT(*) AS count").
		Where("account_type = ? AND created_at >= ? AND created_at < ?", pkgauth.AccountTypeUser, start, end).
		Group("day").
		Order("day ASC").
		Scan(&rows).Error
	return rows, err
}

func (r *Repo) ListTopProductsAll(ctx context.Context, limit int) ([]TopProductRow, error) {
	var rows []TopProductRow
	err := r.db.WithContext(ctx).
		Table("products").
		Select("id AS product_id, name, cover_path, price_cents, stock, status, sales_count").
		Where("sales_count > 0").
		Order("sales_count DESC, id DESC").
		Limit(limit).
		Scan(&rows).Error
	return rows, err
}

func (r *Repo) ListTopProductsInRange(ctx context.Context, start, end time.Time, limit int) ([]TopProductRow, error) {
	var rows []TopProductRow
	err := r.db.WithContext(ctx).
		Table("order_items").
		Select("products.id AS product_id, products.name, products.cover_path, products.price_cents, products.stock, products.status, COALESCE(SUM(order_items.quantity), 0) AS sales_count, COALESCE(SUM(order_items.subtotal_cents), 0) AS sales_amount_cents").
		Joins("JOIN orders ON orders.id = order_items.order_id").
		Joins("JOIN products ON products.id = order_items.product_id").
		Where("orders.status IN ? AND orders.paid_at IS NOT NULL AND orders.paid_at >= ? AND orders.paid_at < ?", []order.Status{order.StatusPaid, order.StatusCompleted}, start, end).
		Group("products.id, products.name, products.cover_path, products.price_cents, products.stock, products.status").
		Order("sales_count DESC, sales_amount_cents DESC, products.id DESC").
		Limit(limit).
		Scan(&rows).Error
	return rows, err
}
