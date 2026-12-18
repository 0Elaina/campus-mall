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

// CreditForOrderTx 在调用方事务内执行订单退款入账（校验原支付流水存在、同账号且退款不超额，写入 ORDER_REFUND 流水）。
func (s *Service) CreditForOrderTx(ctx context.Context, tx *gorm.DB, in OrderTxInput) (*MutationResult, error) {
	return s.applyOrderTx(ctx, tx, BizTypeOrderRefund, DirectionIn, false, in)
}

// MatchOrderPayIdempotencyTx 在调用方事务内校验给定幂等键是否已用于该订单的支付流水。
func (s *Service) MatchOrderPayIdempotencyTx(ctx context.Context, tx *gorm.DB, accountID int64, bizNo, idempotencyKey string) (bool, error) {
	if tx == nil {
		return false, errors.New("数据库事务连接不能为空")
	}
	key, err := normalizeIdempotencyKey(idempotencyKey)
	if err != nil {
		return false, err
	}
	record, err := s.repo.WithTx(tx).FindTransactionByIdempotency(ctx, accountID, BizTypeOrderPay, key)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return false, nil
		}
		return false, fmt.Errorf("校验订单支付幂等流水失败: %w", err)
	}
	return record.BizNo == bizNo, nil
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
	var reqHash string
	if strx.HasText(in.IdempotencyKey) {
		normalized, err := normalizeIdempotencyKey(in.IdempotencyKey)
		if err != nil {
			return nil, err
		}
		idempotencyKey = normalized
		reqHash = hashIdempotentRequest(bizType, in.AmountCents, bizNo)
	}

	if _, err := loadCustomerAccount(ctx, s.accounts.WithTx(tx), in.AccountID, requireActive); err != nil {
		return nil, err
	}

	txRepo := s.repo.WithTx(tx)

	// 1. 传入幂等键时优先按幂等键查重，同键同参回放、同键异参返冲突。
	if idempotencyKey != "" {
		existing, err := txRepo.FindTransactionByIdempotency(ctx, in.AccountID, bizType, idempotencyKey)
		if err == nil {
			if existing.RequestHash != reqHash {
				return nil, bizerr.New(IDEMPOTENCY_CONFLICT)
			}
			w, err := txRepo.Ensure(ctx, in.AccountID)
			if err != nil {
				return nil, fmt.Errorf("查询钱包失败: %w", err)
			}
			return &MutationResult{Wallet: w, Transaction: existing}, nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, fmt.Errorf("校验订单幂等流水失败: %w", err)
		}
	}

	// 2. 校验业务单号唯一性，防止更换幂等键后重复扣款或退款。
	existingBiz, err := txRepo.FindTransactionByBiz(ctx, bizType, bizNo)
	if err == nil {
		if existingBiz.AccountID != in.AccountID || existingBiz.AmountCents != in.AmountCents ||
			(idempotencyKey != "" && existingBiz.IdempotencyKey != idempotencyKey) {
			return nil, bizerr.New(DUPLICATE_BIZ_TX)
		}
		w, err := txRepo.Ensure(ctx, in.AccountID)
		if err != nil {
			return nil, fmt.Errorf("查询钱包失败: %w", err)
		}
		return &MutationResult{Wallet: w, Transaction: existingBiz}, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("校验订单流水失败: %w", err)
	}

	// 3. 订单退款必须核对原支付流水存在、账号一致且退款金额不超过原支付金额。
	if bizType == BizTypeOrderRefund {
		if err := validateOrderRefundSource(ctx, txRepo, in.AccountID, bizNo, in.AmountCents); err != nil {
			return nil, err
		}
	}

	w, err := txRepo.Ensure(ctx, in.AccountID)
	if err != nil {
		return nil, fmt.Errorf("初始化钱包失败: %w", err)
	}

	remark := strx.DefaultIfBlank(in.Remark, bizNo)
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

func validateOrderRefundSource(ctx context.Context, txRepo *Repo, accountID int64, bizNo string, refundCents int64) error {
	payTx, err := txRepo.FindTransactionByBiz(ctx, BizTypeOrderPay, bizNo)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return bizerr.New(ORIGINAL_TX_NOT_FOUND)
		}
		return fmt.Errorf("查询原支付流水失败: %w", err)
	}
	if payTx.AccountID != accountID {
		return bizerr.New(REFUND_ACCOUNT_MISMATCH)
	}
	if refundCents > payTx.AmountCents {
		return bizerr.New(REFUND_AMOUNT_EXCEEDED)
	}
	return nil
}
