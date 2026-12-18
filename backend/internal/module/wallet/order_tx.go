package wallet

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// OrderTxInput 定义订单支付扣款与退款入账的同事务入参。
type OrderTxInput struct {
	AccountID      int64
	OperatorID     int64
	BizNo          string
	AmountCents    int64
	IdempotencyKey string
	Remark         string
}

// DebitForOrderTx 在调用方事务内执行订单扣款（校验余额充足并写入 ORDER_PAY 流水）。
func (s *Service) DebitForOrderTx(ctx context.Context, tx *gorm.DB, in OrderTxInput) (*MutationResult, error) {
	return s.applyOrderTx(ctx, tx, BizTypeOrderPay, DirectionOut, true, in)
}

// CreditForOrderTx 在调用方事务内执行订单退款入账（写入 ORDER_REFUND 流水）。
func (s *Service) CreditForOrderTx(ctx context.Context, tx *gorm.DB, in OrderTxInput) (*MutationResult, error) {
	return s.applyOrderTx(ctx, tx, BizTypeOrderRefund, DirectionIn, false, in)
}

func (s *Service) applyOrderTx(
	ctx context.Context,
	tx *gorm.DB,
	bizType BizType,
	direction Direction,
	requireActive bool,
	in OrderTxInput,
) (*MutationResult, error) {
	if tx == nil {
		return nil, errors.New("数据库事务连接不能为空")
	}
	bizNo := strings.TrimSpace(in.BizNo)
	if bizNo == "" {
		return nil, errors.New("订单账务流水的业务单号不能为空")
	}
	if in.AmountCents <= 0 {
		return nil, errors.New("订单账务金额必须大于 0")
	}

	var idempotencyKey string
	if strx.HasText(in.IdempotencyKey) {
		normalized, err := normalizeIdempotencyKey(in.IdempotencyKey)
		if err != nil {
			return nil, err
		}
		idempotencyKey = normalized
	}

	if _, err := loadCustomerAccount(ctx, s.accounts.WithTx(tx), in.AccountID, requireActive); err != nil {
		return nil, err
	}

	txRepo := s.repo.WithTx(tx)
	existing, err := txRepo.FindTransactionByBiz(ctx, bizType, bizNo)
	if err == nil {
		if existing.AccountID != in.AccountID || existing.AmountCents != in.AmountCents {
			return nil, bizerr.New(DUPLICATE_BIZ_TX)
		}
		w, err := txRepo.Ensure(ctx, in.AccountID)
		if err != nil {
			return nil, fmt.Errorf("查询钱包失败: %w", err)
		}
		return &MutationResult{Wallet: w, Transaction: existing}, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("校验订单流水失败: %w", err)
	}

	w, err := txRepo.Ensure(ctx, in.AccountID)
	if err != nil {
		return nil, fmt.Errorf("初始化钱包失败: %w", err)
	}

	remark := strx.DefaultIfBlank(in.Remark, bizNo)
	var reqHash string
	if idempotencyKey != "" {
		reqHash = hashIdempotentRequest(bizType, in.AmountCents, bizNo)
	}

	updated, record, err := applyBalanceChangeTx(ctx, txRepo, w, balanceChangeSpec{
		bizType:        bizType,
		bizNo:          bizNo,
		direction:      direction,
		amountCents:    in.AmountCents,
		idempotencyKey: idempotencyKey,
		requestHash:    reqHash,
		operatorID:     in.OperatorID,
		remark:         remark,
	})
	if err != nil {
		return nil, err
	}
	return &MutationResult{Wallet: updated, Transaction: record}, nil
}
