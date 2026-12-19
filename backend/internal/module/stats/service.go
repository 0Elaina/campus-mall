package stats

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	defaultLowStockThreshold = 10
	defaultTrendDays         = 7
	defaultTopLimit          = 10
	maxTopLimit              = 50
	statsTimezoneName        = "UTC+8"

	topRangeAll = "all"
	topRange7d  = "7d"
	topRange14d = "14d"
	topRange30d = "30d"
)

var statsZone = time.FixedZone("CST", 8*3600)

// Service 封装 B 端经营概览、趋势与热销商品排行统计逻辑（固定按 UTC+8 自然日切天）。
type Service struct {
	repo *Repo
}

func NewService(repo *Repo) *Service {
	return &Service{repo: repo}
}

// Overview 返回 B 端首页核心指标（今日/累计发生额、待办计数、低库存与模拟代币池概览）。
func (s *Service) Overview(ctx context.Context, rawThreshold *int) (*OverviewVO, error) {
	threshold := defaultLowStockThreshold
	if rawThreshold != nil {
		if *rawThreshold < 0 {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "low_stock_threshold",
				Message: "必须大于或等于 0",
			})
		}
		threshold = *rawThreshold
	}

	todayStart, todayEnd := dayRangeUTC(timex.NowUTC(), 1)
	today, err := s.loadPeriodMetrics(ctx, &todayStart, &todayEnd)
	if err != nil {
		return nil, err
	}
	total, err := s.loadPeriodMetrics(ctx, nil, nil)
	if err != nil {
		return nil, err
	}

	pendingPayment, err := s.repo.CountOrdersByStatus(ctx, order.StatusPendingPayment)
	if err != nil {
		return nil, fmt.Errorf("统计待支付订单数失败: %w", err)
	}
	pendingFulfill, err := s.repo.CountOrdersByStatus(ctx, order.StatusPaid)
	if err != nil {
		return nil, fmt.Errorf("统计待履约订单数失败: %w", err)
	}
	onSaleProducts, err := s.repo.CountOnSaleProducts(ctx)
	if err != nil {
		return nil, fmt.Errorf("统计在售商品数失败: %w", err)
	}
	lowStockProducts, err := s.repo.CountLowStockProducts(ctx, threshold)
	if err != nil {
		return nil, fmt.Errorf("统计低库存商品数失败: %w", err)
	}
	totalCustomers, err := s.repo.CountCustomers(ctx)
	if err != nil {
		return nil, fmt.Errorf("统计用户总数失败: %w", err)
	}
	totalBalance, err := s.repo.SumCustomerBalanceCents(ctx)
	if err != nil {
		return nil, fmt.Errorf("统计代币总余额失败: %w", err)
	}

	return &OverviewVO{
		Today:                today,
		Total:                total,
		PendingPaymentOrders: pendingPayment,
		PendingFulfillOrders: pendingFulfill,
		OnSaleProducts:       onSaleProducts,
		LowStockThreshold:    threshold,
		LowStockProducts:     lowStockProducts,
		TotalCustomers:       totalCustomers,
		TotalBalanceCents:    totalBalance,
	}, nil
}

// Trends 返回近 7/14/30 个 UTC+8 自然日的连续趋势数据（无交易日期自动补零）。
func (s *Service) Trends(ctx context.Context, rawDays *int) (*TrendsVO, error) {
	days := defaultTrendDays
	if rawDays != nil {
		if *rawDays != 7 && *rawDays != 14 && *rawDays != 30 {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "days",
				Message: "必须是以下取值之一: 7 14 30",
			})
		}
		days = *rawDays
	}

	start, end := dayRangeUTC(timex.NowUTC(), days)
	paidRows, err := s.repo.ListDailyPaidOrders(ctx, start, end)
	if err != nil {
		return nil, fmt.Errorf("统计每日成交趋势失败: %w", err)
	}
	refundRows, err := s.repo.ListDailyRefundOrders(ctx, start, end)
	if err != nil {
		return nil, fmt.Errorf("统计每日退款趋势失败: %w", err)
	}
	customerRows, err := s.repo.ListDailyNewCustomers(ctx, start, end)
	if err != nil {
		return nil, fmt.Errorf("统计每日新增用户失败: %w", err)
	}

	items := make([]TrendItemVO, days)
	indexByDay := make(map[string]int, days)
	localStart := start.In(statsZone)
	for i := 0; i < days; i++ {
		dayStr := localStart.AddDate(0, 0, i).Format("2006-01-02")
		items[i] = TrendItemVO{Date: dayStr}
		indexByDay[dayStr] = i
	}

	for _, r := range paidRows {
		if idx, ok := indexByDay[r.Day]; ok {
			items[idx].PaidOrderCount = r.Count
			items[idx].GMVCents = r.AmountCents
		}
	}
	for _, r := range refundRows {
		if idx, ok := indexByDay[r.Day]; ok {
			items[idx].RefundOrderCount = r.Count
			items[idx].RefundCents = r.AmountCents
		}
	}
	for _, r := range customerRows {
		if idx, ok := indexByDay[r.Day]; ok {
			items[idx].NewCustomers = r.Count
		}
	}
	for i := range items {
		items[i].NetSalesCents = items[i].GMVCents - items[i].RefundCents
	}

	return &TrendsVO{
		Days:     days,
		Timezone: statsTimezoneName,
		Items:    items,
	}, nil
}

// TopProducts 返回热销商品排行，通过 range 显式区分累计销量（all）与近期成交明细聚合（7d/14d/30d）。
func (s *Service) TopProducts(ctx context.Context, rawRange string, rawLimit *int) (*TopProductsVO, error) {
	rangeKey, recentDays, err := parseTopRange(rawRange)
	if err != nil {
		return nil, err
	}

	limit := defaultTopLimit
	if rawLimit != nil {
		if *rawLimit < 1 || *rawLimit > maxTopLimit {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "limit",
				Message: fmt.Sprintf("必须在 1 到 %d 之间", maxTopLimit),
			})
		}
		limit = *rawLimit
	}

	var (
		rows          []TopProductRow
		includeAmount bool
	)
	if rangeKey == topRangeAll {
		rows, err = s.repo.ListTopProductsAll(ctx, limit)
	} else {
		includeAmount = true
		start, end := dayRangeUTC(timex.NowUTC(), recentDays)
		rows, err = s.repo.ListTopProductsInRange(ctx, start, end, limit)
	}
	if err != nil {
		return nil, fmt.Errorf("查询热销商品排行失败: %w", err)
	}

	items := make([]TopProductVO, 0, len(rows))
	for _, row := range rows {
		items = append(items, newTopProductVO(row, includeAmount))
	}
	return &TopProductsVO{
		Range: rangeKey,
		Items: items,
	}, nil
}

func (s *Service) loadPeriodMetrics(ctx context.Context, start, end *time.Time) (PeriodMetricsVO, error) {
	paid, err := s.repo.SumPaidOrders(ctx, start, end)
	if err != nil {
		return PeriodMetricsVO{}, fmt.Errorf("统计成交订单失败: %w", err)
	}
	refund, err := s.repo.SumRefundOrders(ctx, start, end)
	if err != nil {
		return PeriodMetricsVO{}, fmt.Errorf("统计退款订单失败: %w", err)
	}
	recharge, err := s.repo.SumRechargeCents(ctx, start, end)
	if err != nil {
		return PeriodMetricsVO{}, fmt.Errorf("统计充值总额失败: %w", err)
	}
	return PeriodMetricsVO{
		PaidOrderCount:   paid.Count,
		GMVCents:         paid.AmountCents,
		RefundOrderCount: refund.Count,
		RefundCents:      refund.AmountCents,
		NetSalesCents:    paid.AmountCents - refund.AmountCents,
		RechargeCents:    recharge,
	}, nil
}

func parseTopRange(raw string) (string, int, error) {
	key := strings.TrimSpace(raw)
	if key == "" {
		return topRangeAll, 0, nil
	}
	switch key {
	case topRangeAll:
		return topRangeAll, 0, nil
	case topRange7d:
		return topRange7d, 7, nil
	case topRange14d:
		return topRange14d, 14, nil
	case topRange30d:
		return topRange30d, 30, nil
	default:
		return "", 0, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "range",
			Message: "必须是以下取值之一: all 7d 14d 30d",
		})
	}
}

// dayRangeUTC 按 UTC+8 切分包含今天的最近 days 个自然日，返回对应的 UTC [start, end) 区间。
func dayRangeUTC(now time.Time, days int) (time.Time, time.Time) {
	localNow := now.In(statsZone)
	y, m, d := localNow.Date()
	todayStart := time.Date(y, m, d, 0, 0, 0, 0, statsZone)
	start := todayStart.AddDate(0, 0, -(days - 1)).UTC()
	end := todayStart.AddDate(0, 0, 1).UTC()
	return start, end
}
