package order

import (
	"context"
	"errors"
	"fmt"
	"log/slog"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

// CloseExpiredOrders 后台定时任务：关闭已超时的待支付订单并回补商品库存。
func (s *Service) CloseExpiredOrders(ctx context.Context) error {
	var totalClosed int
	for {
		now := timex.NowUTC()
		expired, err := s.repo.ListExpiredUnpaid(ctx, now, orderSchedulerBatchSize)
		if err != nil {
			return fmt.Errorf("扫描超时未付订单失败: %w", err)
		}
		if len(expired) == 0 {
			break
		}

		for i := range expired {
			orderCopy := expired[i]
			if err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
				_, err := s.cancelLoadedOrderTx(ctx, tx, &orderCopy, 0, CancelActorSystem, "支付超时自动关闭")
				var bizErr *bizerr.Error
				if errors.As(err, &bizErr) && bizErr.Code.Code == ORDER_STATUS_INVALID.Code {
					return nil
				}
				if err != nil {
					return err
				}
				totalClosed++
				return nil
			}); err != nil {
				return fmt.Errorf("关闭超时订单 %s 失败: %w", orderCopy.OrderNo, err)
			}
		}

		if len(expired) < orderSchedulerBatchSize {
			break
		}
	}

	if totalClosed > 0 {
		slog.InfoContext(ctx, "已自动关闭超时未付订单", "count", totalClosed)
	}
	return nil
}

// AutoCompletePaidOrders 后台定时任务：自动完结超过配置时长的已支付订单。
func (s *Service) AutoCompletePaidOrders(ctx context.Context) error {
	var totalCompleted int64
	for {
		now := timex.NowUTC()
		var batchCount int64
		err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
			txRepo := s.repo.WithTx(tx)
			ids, err := txRepo.FindDueAutoCompleteIDs(ctx, now, orderSchedulerBatchSize)
			if err != nil {
				return fmt.Errorf("扫描待自动完成订单失败: %w", err)
			}
			if len(ids) == 0 {
				return nil
			}
			affected, err := txRepo.BatchMarkCompletedByIDs(ctx, ids, now)
			if err != nil {
				return fmt.Errorf("批量自动完成订单失败: %w", err)
			}
			batchCount = affected
			return nil
		})
		if err != nil {
			return err
		}
		if batchCount == 0 {
			break
		}
		totalCompleted += batchCount
		if batchCount < orderSchedulerBatchSize {
			break
		}
	}

	if totalCompleted > 0 {
		slog.InfoContext(ctx, "已自动完结超时未确认订单", "count", totalCompleted)
	}
	return nil
}
