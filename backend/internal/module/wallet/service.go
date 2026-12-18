package wallet

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

const (
	MaxRechargeCents  int64 = 100000 // 单次模拟充值上限 1000.00 代币
	RemarkMaxLen            = 120
	IdempotencyMaxLen       = 64
)

type RechargeInput struct {
	AccountID      int64
	AmountCents    int64
	IdempotencyKey string
	Remark         string
}

type AdjustInput struct {
	AccountID      int64
	OperatorID     int64
	DeltaCents     int64
	IdempotencyKey string
	Remark         string
}

type ListTransactionsInput struct {
	AccountID *int64
	BizType   string
	Direction string
	TxNo      string
	BizNo     string
	Page      pagination.Query
}

// MutationResult 聚合资金变动后的最新钱包状态与账务流水。
type MutationResult struct {
	Wallet      *Wallet
	Transaction *Transaction
}

// Service 封装钱包查询、模拟充值、人工调账、流水查询及订单事务资金协作能力。
type Service struct {
	db       *gorm.DB
	repo     *Repo
	accounts *account.Repo
}

func NewService(db *gorm.DB, repo *Repo, accounts *account.Repo) *Service {
	return &Service{
		db:       db,
		repo:     repo,
		accounts: accounts,
	}
}

// GetMyWallet 获取当前 C 端账号钱包（首次访问按需幂等建户）。
func (s *Service) GetMyWallet(ctx context.Context, accountID int64) (*Wallet, error) {
	return s.ensureCustomerWallet(ctx, accountID, true)
}

// GetWalletByAccount 查询指定 C 端账号钱包（首次访问按需幂等建户）。
func (s *Service) GetWalletByAccount(ctx context.Context, accountID int64) (*Wallet, error) {
	return s.ensureCustomerWallet(ctx, accountID, false)
}

// Recharge 执行 C 端 1:1 模拟充值，依赖 Idempotency-Key 实现真幂等与异参冲突校验。
func (s *Service) Recharge(ctx context.Context, in RechargeInput) (*MutationResult, error) {
	key, err := normalizeIdempotencyKey(in.IdempotencyKey)
	if err != nil {
		return nil, err
	}
	if in.AmountCents <= 0 || in.AmountCents > MaxRechargeCents {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "amount_cents",
			Message: fmt.Sprintf("必须在 1 到 %d 分之间", MaxRechargeCents),
		})
	}
	remark := strx.DefaultIfBlank(in.Remark, "模拟充值")
	if utf8.RuneCountInString(remark) > RemarkMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "remark",
			Message: fmt.Sprintf("不能超过 %d 个字符", RemarkMaxLen),
		})
	}

	reqHash := hashIdempotentRequest(BizTypeRecharge, in.AmountCents, remark)
	return s.applyIdempotentMutation(ctx, mutationSpec{
		accountID:      in.AccountID,
		operatorID:     in.AccountID,
		requireActive:  true,
		bizType:        BizTypeRecharge,
		direction:      DirectionIn,
		amountCents:    in.AmountCents,
		idempotencyKey: key,
		requestHash:    reqHash,
		remark:         remark,
	})
}

// Adjust 执行人工调账（支持正向加款与负向扣减），依赖 Idempotency-Key 实现真幂等。
func (s *Service) Adjust(ctx context.Context, in AdjustInput) (*MutationResult, error) {
	key, err := normalizeIdempotencyKey(in.IdempotencyKey)
	if err != nil {
		return nil, err
	}
	if in.DeltaCents == 0 || in.DeltaCents == math.MinInt64 {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "delta_cents",
			Message: "不能为 0",
		})
	}
	remark := strings.TrimSpace(in.Remark)
	if remark == "" {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "remark",
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(remark) > RemarkMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "remark",
			Message: fmt.Sprintf("不能超过 %d 个字符", RemarkMaxLen),
		})
	}

	direction := DirectionIn
	amount := in.DeltaCents
	if in.DeltaCents < 0 {
		direction = DirectionOut
		amount = -in.DeltaCents
	}

	reqHash := hashIdempotentRequest(BizTypeAdjust, in.DeltaCents, remark)
	return s.applyIdempotentMutation(ctx, mutationSpec{
		accountID:      in.AccountID,
		operatorID:     in.OperatorID,
		requireActive:  false,
		bizType:        BizTypeAdjust,
		direction:      direction,
		amountCents:    amount,
		idempotencyKey: key,
		requestHash:    reqHash,
		remark:         remark,
	})
}

// ListTransactions 分页筛选账务流水（requireActiveCustomer 为 true 时同时校验 C 端账号状态）。
func (s *Service) ListTransactions(ctx context.Context, in ListTransactionsInput, requireActiveCustomer bool) (pagination.Result[Transaction], error) {
	if requireActiveCustomer && in.AccountID != nil {
		if _, err := loadCustomerAccount(ctx, s.accounts, *in.AccountID, true); err != nil {
			return pagination.Result[Transaction]{}, err
		}
	}

	bizType, err := parseBizType(in.BizType)
	if err != nil {
		return pagination.Result[Transaction]{}, err
	}
	direction, err := parseDirection(in.Direction)
	if err != nil {
		return pagination.Result[Transaction]{}, err
	}

	items, total, err := s.repo.ListTransactions(ctx, TxListFilter{
		AccountID: in.AccountID,
		BizType:   bizType,
		Direction: direction,
		TxNo:      in.TxNo,
		BizNo:     in.BizNo,
		Page:      in.Page,
	})
	if err != nil {
		return pagination.Result[Transaction]{}, fmt.Errorf("查询账务流水失败: %w", err)
	}
	return pagination.NewResult(items, total, in.Page), nil
}

type mutationSpec struct {
	accountID      int64
	operatorID     int64
	requireActive  bool
	bizType        BizType
	direction      Direction
	amountCents    int64
	idempotencyKey string
	requestHash    string
	remark         string
}

func (s *Service) ensureCustomerWallet(ctx context.Context, accountID int64, requireActive bool) (*Wallet, error) {
	var w *Wallet
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if _, err := loadCustomerAccount(ctx, s.accounts.WithTx(tx), accountID, requireActive); err != nil {
			return err
		}
		ensured, err := s.repo.WithTx(tx).Ensure(ctx, accountID)
		if err != nil {
			return fmt.Errorf("初始化钱包失败: %w", err)
		}
		w = ensured
		return nil
	})
	if err != nil {
		return nil, err
	}
	return w, nil
}

func (s *Service) applyIdempotentMutation(ctx context.Context, spec mutationSpec) (*MutationResult, error) {
	var res *MutationResult
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if _, err := loadCustomerAccount(ctx, s.accounts.WithTx(tx), spec.accountID, spec.requireActive); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		existing, err := txRepo.FindTransactionByIdempotency(ctx, spec.accountID, spec.bizType, spec.idempotencyKey)
		if err == nil {
			if existing.RequestHash != spec.requestHash {
				return bizerr.New(IDEMPOTENCY_CONFLICT)
			}
			w, err := txRepo.Ensure(ctx, spec.accountID)
			if err != nil {
				return fmt.Errorf("查询钱包失败: %w", err)
			}
			res = &MutationResult{Wallet: w, Transaction: existing}
			return nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("校验幂等流水失败: %w", err)
		}

		w, err := txRepo.Ensure(ctx, spec.accountID)
		if err != nil {
			return fmt.Errorf("初始化钱包失败: %w", err)
		}

		updated, txRecord, err := applyBalanceChangeTx(ctx, txRepo, w, balanceChangeSpec{
			bizType:        spec.bizType,
			direction:      spec.direction,
			amountCents:    spec.amountCents,
			idempotencyKey: spec.idempotencyKey,
			requestHash:    spec.requestHash,
			operatorID:     spec.operatorID,
			remark:         spec.remark,
		})
		if err != nil {
			return err
		}
		res = &MutationResult{Wallet: updated, Transaction: txRecord}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return res, nil
}

type balanceChangeSpec struct {
	bizType        BizType
	bizNo          string
	direction      Direction
	amountCents    int64
	idempotencyKey string
	requestHash    string
	operatorID     int64
	remark         string
}

func applyBalanceChangeTx(ctx context.Context, txRepo *Repo, w *Wallet, spec balanceChangeSpec) (*Wallet, *Transaction, error) {
	var (
		latest *Wallet
		ok     bool
		err    error
	)
	switch spec.direction {
	case DirectionIn:
		latest, ok, err = txRepo.Credit(ctx, w, spec.amountCents)
		if err != nil {
			return nil, nil, fmt.Errorf("增加钱包余额失败: %w", err)
		}
		if !ok {
			return nil, nil, bizerr.New(BALANCE_OVERFLOW)
		}
	case DirectionOut:
		latest, ok, err = txRepo.Debit(ctx, w, spec.amountCents)
		if err != nil {
			return nil, nil, fmt.Errorf("扣减钱包余额失败: %w", err)
		}
		if !ok {
			return nil, nil, bizerr.New(INSUFFICIENT_BALANCE)
		}
	default:
		return nil, nil, fmt.Errorf("未知的资金变动方向: %q", spec.direction)
	}

	txNo, err := uuid.NewV7()
	if err != nil {
		return nil, nil, fmt.Errorf("生成流水号失败: %w", err)
	}

	record := &Transaction{
		TxNo:              txNo.String(),
		WalletID:          latest.ID,
		AccountID:         latest.AccountID,
		BizType:           spec.bizType,
		BizNo:             spec.bizNo,
		Direction:         spec.direction,
		AmountCents:       spec.amountCents,
		BalanceAfterCents: latest.BalanceCents,
		IdempotencyKey:    spec.idempotencyKey,
		RequestHash:       spec.requestHash,
		OperatorID:        spec.operatorID,
		Remark:            spec.remark,
	}
	if err := txRepo.CreateTransaction(ctx, record); err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			if spec.bizNo != "" {
				return nil, nil, bizerr.New(DUPLICATE_BIZ_TX)
			}
			return nil, nil, bizerr.New(IDEMPOTENCY_CONFLICT)
		}
		return nil, nil, fmt.Errorf("写入账务流水失败: %w", err)
	}
	return latest, record, nil
}

func loadCustomerAccount(ctx context.Context, accounts *account.Repo, accountID int64, requireActive bool) (*account.UserAccount, error) {
	acc, err := accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(account.ACCOUNT_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询账号失败: %w", err)
	}
	if acc.AccountType != pkgauth.AccountTypeUser {
		return nil, bizerr.New(account.ACCOUNT_NOT_FOUND)
	}
	if requireActive && !acc.IsActive() {
		return nil, bizerr.New(account.ACCOUNT_DISABLED)
	}
	return acc, nil
}

func normalizeIdempotencyKey(raw string) (string, error) {
	key := strings.TrimSpace(raw)
	if key == "" {
		return "", bizerr.New(IDEMPOTENCY_KEY_REQUIRED)
	}
	if len(key) > IdempotencyMaxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "idempotency_key",
			Message: fmt.Sprintf("长度不能超过 %d 个字符", IdempotencyMaxLen),
		})
	}
	for i := 0; i < len(key); i++ {
		if key[i] < 0x21 || key[i] > 0x7e {
			return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "idempotency_key",
				Message: "仅允许可见 ASCII 字符且不能包含空白",
			})
		}
	}
	return key, nil
}

func hashIdempotentRequest(bizType BizType, value int64, remark string) string {
	sum := sha256.Sum256([]byte(fmt.Sprintf("%s:%d:%s", bizType, value, remark)))
	return hex.EncodeToString(sum[:])
}

func parseBizType(raw string) (BizType, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	bt := BizType(trimmed)
	switch bt {
	case BizTypeRecharge, BizTypeOrderPay, BizTypeOrderRefund, BizTypeAdjust:
		return bt, nil
	default:
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "biz_type",
			Message: "必须是以下取值之一: RECHARGE ORDER_PAY ORDER_REFUND MANUAL_ADJUST",
		})
	}
}

func parseDirection(raw string) (Direction, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	dir := Direction(trimmed)
	if dir != DirectionIn && dir != DirectionOut {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "direction",
			Message: "必须是以下取值之一: IN OUT",
		})
	}
	return dir, nil
}
