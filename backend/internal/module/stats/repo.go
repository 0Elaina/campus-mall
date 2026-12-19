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

// OrderOverviewRow 承载单次扫描 orders 表聚合出的全部概览指标。
type OrderOverviewRow struct {
	TodayPaidCount    int64
	TodayGMVCents     int64
	TodayRefundCount  int64
	TodayRefundCents  int64
	TotalPaidCount    int64
	TotalGMVCents     int64
	TotalRefundCount  int64
	TotalRefundCents  int64
	PendingPaymentCnt int64
	PendingFulfillCnt int64
}

// ProductOverviewRow 承载单次扫描 products 表聚合出的商品与低库存数量。
type ProductOverviewRow struct {
	OnSaleCount   int64
	LowStockCount int64
}

// RechargeOverviewRow 承载单次扫描 wallet_transactions 表聚合出的充值总额。
type RechargeOverviewRow struct {
	TodayRechargeCents int64
	TotalRechargeCents int64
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

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) GetOrderOverview(ctx context.Context, todayStart, todayEnd time.Time) (OrderOverviewRow, error) {
	var row OrderOverviewRow
	err := r.db.WithContext(ctx).
		Table("orders").
		Select(
			"COUNT(CASE WHEN paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ? THEN 1 END) AS today_paid_count, "+
				"COALESCE(SUM(CASE WHEN paid_at IS NOT NULL AND paid_at >= ? AND paid_at < ? THEN total_amount_cents ELSE 0 END), 0) AS today_gmv_cents, "+
				"COUNT(CASE WHEN status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL AND cancelled_at >= ? AND cancelled_at < ? THEN 1 END) AS today_refund_count, "+
				"COALESCE(SUM(CASE WHEN status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL AND cancelled_at >= ? AND cancelled_at < ? THEN total_amount_cents ELSE 0 END), 0) AS today_refund_cents, "+
				"COUNT(CASE WHEN paid_at IS NOT NULL THEN 1 END) AS total_paid_count, "+
				"COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN total_amount_cents ELSE 0 END), 0) AS total_gmv_cents, "+
				"COUNT(CASE WHEN status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL THEN 1 END) AS total_refund_count, "+
				"COALESCE(SUM(CASE WHEN status = ? AND paid_at IS NOT NULL AND cancelled_at IS NOT NULL THEN total_amount_cents ELSE 0 END), 0) AS total_refund_cents, "+
				"COUNT(CASE WHEN status = ? THEN 1 END) AS pending_payment_cnt, "+
				"COUNT(CASE WHEN status = ? THEN 1 END) AS pending_fulfill_cnt",
			todayStart, todayEnd,
			todayStart, todayEnd,
			order.StatusCancelled, todayStart, todayEnd,
			order.StatusCancelled, todayStart, todayEnd,
			order.StatusCancelled,
			order.StatusCancelled,
			order.StatusPendingPayment,
			order.StatusPaid,
		).
		Scan(&row).Error
	return row, err
}

func (r *Repo) GetProductOverview(ctx context.Context, lowStockThreshold int) (ProductOverviewRow, error) {
	var row ProductOverviewRow
	err := r.db.WithContext(ctx).
		Table("products").
		Select(
			"COUNT(CASE WHEN status = ? THEN 1 END) AS on_sale_count, "+
				"COUNT(CASE WHEN stock <= ? THEN 1 END) AS low_stock_count",
			catalog.ProductStatusOnSale,
			lowStockThreshold,
		).
		Scan(&row).Error
	return row, err
}

func (r *Repo) GetRechargeOverview(ctx context.Context, todayStart, todayEnd time.Time) (RechargeOverviewRow, error) {
	var row RechargeOverviewRow
	err := r.db.WithContext(ctx).
		Table("wallet_transactions").
		Select(
			"COALESCE(SUM(CASE WHEN created_at >= ? AND created_at < ? THEN amount_cents ELSE 0 END), 0) AS today_recharge_cents, "+
				"COALESCE(SUM(amount_cents), 0) AS total_recharge_cents",
			todayStart, todayEnd,
		).
		Where("biz_type = ?", wallet.BizTypeRecharge).
		Scan(&row).Error
	return row, err
}

func (r *Repo) CountCustomers(ctx context.Context) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Table("user_accounts").
		Where("account_type = ?", pkgauth.AccountTypeUser).
		Count(&count).Error
	return count, err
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
