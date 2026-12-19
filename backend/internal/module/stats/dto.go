package stats

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
)

// OverviewQuery 定义经营概览查询参数。
type OverviewQuery struct {
	LowStockThreshold *int `form:"low_stock_threshold"`
}

// TrendsQuery 定义近 N 天趋势查询参数。
type TrendsQuery struct {
	Days *int `form:"days"`
}

// TopProductsQuery 定义热销商品排行查询参数。
type TopProductsQuery struct {
	Range string `form:"range"`
	Limit *int   `form:"limit"`
}

// PeriodMetricsVO 表示单个统计周期内的订单发生额与充值指标（单位：分）。
type PeriodMetricsVO struct {
	PaidOrderCount   int64 `json:"paid_order_count"`
	GMVCents         int64 `json:"gmv_cents"`
	RefundOrderCount int64 `json:"refund_order_count"`
	RefundCents      int64 `json:"refund_cents"`
	NetSalesCents    int64 `json:"net_sales_cents"`
	RechargeCents    int64 `json:"recharge_cents"`
}

// OverviewVO 表示 B 端经营概览首页核心指标。
type OverviewVO struct {
	Today                PeriodMetricsVO `json:"today"`
	Total                PeriodMetricsVO `json:"total"`
	PendingPaymentOrders int64           `json:"pending_payment_orders"`
	PendingFulfillOrders int64           `json:"pending_fulfill_orders"`
	OnSaleProducts       int64           `json:"on_sale_products"`
	LowStockThreshold    int             `json:"low_stock_threshold"`
	LowStockProducts     int64           `json:"low_stock_products"`
	TotalCustomers       int64           `json:"total_customers"`
	TotalBalanceCents    int64           `json:"total_balance_cents"`
}

// TrendItemVO 表示单个自然日（UTC+8）的经营趋势数据。
type TrendItemVO struct {
	Date             string `json:"date"`
	PaidOrderCount   int64  `json:"paid_order_count"`
	GMVCents         int64  `json:"gmv_cents"`
	RefundOrderCount int64  `json:"refund_order_count"`
	RefundCents      int64  `json:"refund_cents"`
	NetSalesCents    int64  `json:"net_sales_cents"`
	NewCustomers     int64  `json:"new_customers"`
}

// TrendsVO 表示近 N 天经营趋势响应。
type TrendsVO struct {
	Days     int           `json:"days"`
	Timezone string        `json:"timezone"`
	Items    []TrendItemVO `json:"items"`
}

// TopProductVO 表示热销商品排行单项（product_id 显式转为 string）。
type TopProductVO struct {
	ProductID        string                `json:"product_id"`
	Name             string                `json:"name"`
	CoverPath        string                `json:"cover_path"`
	PriceCents       int64                 `json:"price_cents"`
	Stock            int                   `json:"stock"`
	Status           catalog.ProductStatus `json:"status"`
	SalesCount       int64                 `json:"sales_count"`
	SalesAmountCents *int64                `json:"sales_amount_cents,omitempty"`
}

// TopProductsVO 表示热销商品排行响应，range 显式区分累计与近期统计口径。
type TopProductsVO struct {
	Range string         `json:"range"`
	Items []TopProductVO `json:"items"`
}

func newTopProductVO(row TopProductRow, includeAmount bool) TopProductVO {
	vo := TopProductVO{
		ProductID:  strconv.FormatInt(row.ProductID, 10),
		Name:       row.Name,
		CoverPath:  row.CoverPath,
		PriceCents: row.PriceCents,
		Stock:      row.Stock,
		Status:     row.Status,
		SalesCount: row.SalesCount,
	}
	if includeAmount {
		amt := row.SalesAmountCents
		vo.SalesAmountCents = &amt
	}
	return vo
}
