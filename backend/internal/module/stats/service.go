package stats

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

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
	db   *gorm.DB
	repo *Repo
}

func NewService(db *gorm.DB, repo *Repo) *Service {
	return &Service{db: db, repo: repo}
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
	var vo *OverviewVO
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)

		orderStats, err := txRepo.GetOrderOverview(ctx, todayStart, todayEnd)
		if err != nil {
			return fmt.Errorf("统计订单概览失败: %w", err)
		}
		productStats, err := txRepo.GetProductOverview(ctx, threshold)
		if err != nil {
			return fmt.Errorf("统计商品概览失败: %w", err)
		}
		rechargeStats, err := txRepo.GetRechargeOverview(ctx, todayStart, todayEnd)
		if err != nil {
			return fmt.Errorf("统计充值概览失败: %w", err)
		}
		totalCustomers, err := txRepo.CountCustomers(ctx)
		if err != nil {
			return fmt.Errorf("统计用户总数失败: %w", err)
		}
		totalBalance, err := txRepo.SumCustomerBalanceCents(ctx)
		if err != nil {
			return fmt.Errorf("统计代币总余额失败: %w", err)
		}

		vo = &OverviewVO{
			Today: PeriodMetricsVO{
				PaidOrderCount:   orderStats.TodayPaidCount,
				GMVCents:         orderStats.TodayGMVCents,
				RefundOrderCount: orderStats.TodayRefundCount,
				RefundCents:      orderStats.TodayRefundCents,
				NetSalesCents:    orderStats.TodayGMVCents - orderStats.TodayRefundCents,
				RechargeCents:    rechargeStats.TodayRechargeCents,
			},
			Total: PeriodMetricsVO{
				PaidOrderCount:   orderStats.TotalPaidCount,
				GMVCents:         orderStats.TotalGMVCents,
				RefundOrderCount: orderStats.TotalRefundCount,
				RefundCents:      orderStats.TotalRefundCents,
				NetSalesCents:    orderStats.TotalGMVCents - orderStats.TotalRefundCents,
				RechargeCents:    rechargeStats.TotalRechargeCents,
			},
			PendingPaymentOrders: orderStats.PendingPaymentCnt,
			PendingFulfillOrders: orderStats.PendingFulfillCnt,
			OnSaleProducts:       productStats.OnSaleCount,
			LowStockThreshold:    threshold,
			LowStockProducts:     productStats.LowStockCount,
			TotalCustomers:       totalCustomers,
			TotalBalanceCents:    totalBalance,
		}
		return nil
	}, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return nil, err
	}
	return vo, nil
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
	var (
		paidRows     []DailyOrderRow
		refundRows   []DailyOrderRow
		customerRows []DailyCountRow
	)
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		var txErr error
		paidRows, txErr = txRepo.ListDailyPaidOrders(ctx, start, end)
		if txErr != nil {
			return fmt.Errorf("统计每日成交趋势失败: %w", txErr)
		}
		refundRows, txErr = txRepo.ListDailyRefundOrders(ctx, start, end)
		if txErr != nil {
			return fmt.Errorf("统计每日退款趋势失败: %w", txErr)
		}
		customerRows, txErr = txRepo.ListDailyNewCustomers(ctx, start, end)
		if txErr != nil {
			return fmt.Errorf("统计每日新增用户失败: %w", txErr)
		}
		return nil
	}, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return nil, err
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
