package order

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const cancelReasonMaxLen = 120

type CancelInput struct {
	AccountID  *int64
	OperatorID int64
	OrderNo    string
	Actor      CancelActor
	Reason     string
}

// Confirm C 端自助确认收货或确认自提完成（PAID -> COMPLETED）。
func (s *Service) Confirm(ctx context.Context, accountID int64, orderNo string) (*Detail, error) {
	trimmed := strings.TrimSpace(orderNo)
	if trimmed == "" {
		return nil, bizerr.New(ORDER_NOT_FOUND)
	}

	var detail *Detail
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		o, err := txRepo.FindByAccountAndOrderNo(ctx, accountID, trimmed)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ORDER_NOT_FOUND)
			}
			return fmt.Errorf("查询订单失败: %w", err)
		}
		if o.Status != StatusPaid {
			return bizerr.New(ORDER_STATUS_INVALID)
		}

		ok, err := txRepo.MarkCompleted(ctx, o, timex.NowUTC())
		if err != nil {
			return fmt.Errorf("确认完成订单失败: %w", err)
		}
		if !ok {
			return bizerr.New(ORDER_STATUS_INVALID)
		}

		items, err := txRepo.ListItemsByOrderID(ctx, o.ID)
		if err != nil {
			return fmt.Errorf("查询订单明细失败: %w", err)
		}
		detail = &Detail{Order: o, Items: items}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return detail, nil
}

// BatchComplete 批量将 PAID 状态的订单标记为已完成（单条复用单元素切片，单次上限 50）。
func (s *Service) BatchComplete(ctx context.Context, rawOrderNos []string) (int64, error) {
	orderNos, err := normalizeOrderNos(rawOrderNos, orderCompleteBatchLimit)
	if err != nil {
		return 0, err
	}

	var completed int64
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txRepo := s.repo.WithTx(tx)
		orders, err := txRepo.FindByOrderNos(ctx, orderNos)
		if err != nil {
			return fmt.Errorf("查询目标订单失败: %w", err)
		}
		if len(orders) != len(orderNos) {
			return bizerr.New(ORDER_NOT_FOUND)
		}

		ids := make([]int64, 0, len(orders))
		for _, o := range orders {
			if o.Status != StatusPaid {
				return bizerr.New(ORDER_STATUS_INVALID)
			}
			ids = append(ids, o.ID)
		}

		affected, err := txRepo.BatchMarkCompletedByIDs(ctx, ids, timex.NowUTC())
		if err != nil {
			return fmt.Errorf("批量完成订单失败: %w", err)
		}
		if affected != int64(len(ids)) {
			return bizerr.New(ORDER_STATUS_INVALID)
		}
		completed = affected
		return nil
	})
	if err != nil {
		return 0, err
	}
	return completed, nil
}

// Cancel 取消未完成订单（PENDING_PAYMENT 仅回补库存；PAID 同时全额退回代币并回扣销量）。
func (s *Service) Cancel(ctx context.Context, in CancelInput) (*Detail, error) {
	trimmedNo := strings.TrimSpace(in.OrderNo)
	if trimmedNo == "" {
		return nil, bizerr.New(ORDER_NOT_FOUND)
	}

	reason := strings.TrimSpace(in.Reason)
	if in.Actor == CancelActorMerchant && reason == "" {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "reason",
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(reason) > cancelReasonMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "reason",
			Message: fmt.Sprintf("不能超过 %d 个字符", cancelReasonMaxLen),
		})
	}
	if reason == "" {
		reason = "买家主动取消"
	}

	var detail *Detail
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if in.AccountID != nil {
			if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), *in.AccountID); err != nil {
				return err
			}
		}

		txRepo := s.repo.WithTx(tx)
		var (
			o   *Order
			err error
		)
		if in.AccountID != nil {
			o, err = txRepo.FindByAccountAndOrderNo(ctx, *in.AccountID, trimmedNo)
		} else {
			o, err = txRepo.FindByOrderNo(ctx, trimmedNo)
		}
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ORDER_NOT_FOUND)
			}
			return fmt.Errorf("查询订单失败: %w", err)
		}

		cancelled, err := s.cancelLoadedOrderTx(ctx, tx, o, in.OperatorID, in.Actor, reason)
		if err != nil {
			return err
		}
		detail = cancelled
		return nil
	})
	if err != nil {
		return nil, err
	}
	return detail, nil
}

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

func (s *Service) cancelLoadedOrderTx(
	ctx context.Context,
	tx *gorm.DB,
	o *Order,
	operatorID int64,
	actor CancelActor,
	reason string,
) (*Detail, error) {
	if o.Status != StatusPendingPayment && o.Status != StatusPaid {
		return nil, bizerr.New(ORDER_STATUS_INVALID)
	}
	if actor == CancelActorSystem && o.Status != StatusPendingPayment {
		return nil, bizerr.New(ORDER_STATUS_INVALID)
	}

	prevStatus := o.Status
	txRepo := s.repo.WithTx(tx)
	ok, err := txRepo.MarkCancelled(ctx, o, prevStatus, actor, reason, timex.NowUTC())
	if err != nil {
		return nil, fmt.Errorf("取消订单失败: %w", err)
	}
	if !ok {
		return nil, bizerr.New(ORDER_STATUS_INVALID)
	}

	items, err := txRepo.ListItemsByOrderID(ctx, o.ID)
	if err != nil {
		return nil, fmt.Errorf("查询订单明细失败: %w", err)
	}

	txProducts := s.products.WithTx(tx)
	for _, item := range items {
		if err := txProducts.RestoreStock(ctx, item.ProductID, item.Quantity); err != nil {
			return nil, fmt.Errorf("回补商品库存失败: %w", err)
		}
		if prevStatus == StatusPaid {
			if err := txProducts.AdjustSales(ctx, item.ProductID, -item.Quantity); err != nil {
				return nil, fmt.Errorf("回扣商品销量失败: %w", err)
			}
		}
	}

	if prevStatus == StatusPaid && o.TotalAmountCents > 0 {
		if _, err := s.wallets.CreditForOrderTx(ctx, tx, wallet.OrderTxInput{
			AccountID:   o.AccountID,
			OperatorID:  operatorID,
			BizNo:       o.OrderNo,
			AmountCents: o.TotalAmountCents,
			Remark:      "订单退款 " + o.OrderNo,
		}); err != nil {
			return nil, err
		}
	}

	return &Detail{Order: o, Items: items}, nil
}

func normalizeOrderNos(raw []string, maxCount int) ([]string, error) {
	if len(raw) == 0 {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "订单号列表不能为空")
	}
	if maxCount > 0 && len(raw) > maxCount {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, fmt.Sprintf("单次最多处理 %d 条记录", maxCount))
	}

	seen := make(map[string]struct{}, len(raw))
	orderNos := make([]string, 0, len(raw))
	for _, item := range raw {
		no := strings.TrimSpace(item)
		if no == "" || strx.IsBlank(no) {
			return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "订单号不能为空")
		}
		if _, exists := seen[no]; exists {
			continue
		}
		seen[no] = struct{}{}
		orderNos = append(orderNos, no)
	}
	return orderNos, nil
}
