package order

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/address"
	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	orderCompleteBatchLimit = 50
	orderSchedulerBatchSize = 50
)

type ListInput struct {
	AccountID       *int64
	Status          string
	FulfillmentType string
	OrderNo         string
	Page            pagination.Query
}

// Service 封装订单创建、代币支付、履约确认、取消退款与定时清理逻辑。
type Service struct {
	cfg       config.OrderConfig
	db        *gorm.DB
	repo      *Repo
	accounts  *account.Repo
	products  *catalog.ProductRepo
	wallets   *wallet.Service
	carts     *cart.Service
	addresses *address.Service
	stores    *store.Service
}

func NewService(
	cfg config.OrderConfig,
	db *gorm.DB,
	repo *Repo,
	accounts *account.Repo,
	products *catalog.ProductRepo,
	wallets *wallet.Service,
	carts *cart.Service,
	addresses *address.Service,
	stores *store.Service,
) *Service {
	return &Service{
		cfg:       cfg,
		db:        db,
		repo:      repo,
		accounts:  accounts,
		products:  products,
		wallets:   wallets,
		carts:     carts,
		addresses: addresses,
		stores:    stores,
	}
}

// Pay 使用 1:1 模拟代币支付待支付订单，同事务扣减钱包、流转 PAID 并累加商品销量。
func (s *Service) Pay(ctx context.Context, accountID int64, orderNo, idempotencyKey string) (*Detail, error) {
	key, err := normalizeIdempotencyKey(idempotencyKey)
	if err != nil {
		return nil, err
	}

	var detail *Detail
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		o, err := txRepo.FindByAccountAndOrderNo(ctx, accountID, strings.TrimSpace(orderNo))
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(ORDER_NOT_FOUND)
			}
			return fmt.Errorf("查询订单失败: %w", err)
		}

		items, err := txRepo.ListItemsByOrderID(ctx, o.ID)
		if err != nil {
			return fmt.Errorf("查询订单明细失败: %w", err)
		}

		if o.Status != StatusPendingPayment {
			if o.PayIdempotencyKey == key {
				detail = &Detail{Order: o, Items: items}
				return nil
			}
			return bizerr.New(ORDER_STATUS_INVALID)
		}

		now := timex.NowUTC()
		if now.After(o.PayExpiresAt) {
			return bizerr.New(ORDER_PAY_EXPIRED)
		}

		if existingPaid, err := txRepo.FindByPayIdempotency(ctx, accountID, key); err == nil {
			if existingPaid.ID != o.ID {
				return bizerr.New(ORDER_IDEMPOTENCY_CONFLICT)
			}
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("校验支付幂等记录失败: %w", err)
		}

		if o.TotalAmountCents > 0 {
			if _, err := s.wallets.DebitForOrderTx(ctx, tx, wallet.OrderTxInput{
				AccountID:      accountID,
				OperatorID:     accountID,
				BizNo:          o.OrderNo,
				AmountCents:    o.TotalAmountCents,
				IdempotencyKey: key,
				Remark:         "订单支付 " + o.OrderNo,
			}); err != nil {
				return err
			}
		}

		autoCompleteAt := now.Add(s.cfg.AutoCompleteAfter)
		ok, err := txRepo.MarkPaid(ctx, o, key, now, autoCompleteAt)
		if err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(ORDER_IDEMPOTENCY_CONFLICT)
			}
			return fmt.Errorf("更新订单支付状态失败: %w", err)
		}
		if !ok {
			return bizerr.New(ORDER_STATUS_INVALID)
		}
		o.PayIdempotencyKey = key

		if err := s.products.WithTx(tx).AdjustSalesBatch(ctx, buildStockDeltas(items, 1)); err != nil {
			return fmt.Errorf("批量累加商品销量失败: %w", err)
		}

		detail = &Detail{Order: o, Items: items}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return detail, nil
}

// GetByOrderNo 查询订单详情；accountID 非 nil 时校验订单归属。
func (s *Service) GetByOrderNo(ctx context.Context, accountID *int64, orderNo string) (*Detail, error) {
	trimmed := strings.TrimSpace(orderNo)
	if trimmed == "" {
		return nil, bizerr.New(ORDER_NOT_FOUND)
	}

	var (
		o   *Order
		err error
	)
	if accountID != nil {
		if err := ensureActiveCustomer(ctx, s.accounts, *accountID); err != nil {
			return nil, err
		}
		o, err = s.repo.FindByAccountAndOrderNo(ctx, *accountID, trimmed)
	} else {
		o, err = s.repo.FindByOrderNo(ctx, trimmed)
	}
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(ORDER_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询订单详情失败: %w", err)
	}

	items, err := s.repo.ListItemsByOrderID(ctx, o.ID)
	if err != nil {
		return nil, fmt.Errorf("查询订单明细失败: %w", err)
	}
	return &Detail{Order: o, Items: items}, nil
}

// List 分页筛选订单列表（requireActiveCustomer 为 true 时同时校验 C 端账号状态），并通过单次批量查询装配订单明细。
func (s *Service) List(ctx context.Context, in ListInput, requireActiveCustomer bool) (pagination.Result[Detail], error) {
	if requireActiveCustomer && in.AccountID != nil {
		if err := ensureActiveCustomer(ctx, s.accounts, *in.AccountID); err != nil {
			return pagination.Result[Detail]{}, err
		}
	}

	status, err := parseOrderStatus(in.Status)
	if err != nil {
		return pagination.Result[Detail]{}, err
	}
	fulfillment, err := parseOptionalFulfillmentType(in.FulfillmentType)
	if err != nil {
		return pagination.Result[Detail]{}, err
	}

	orders, total, err := s.repo.List(ctx, ListFilter{
		AccountID:       in.AccountID,
		Status:          status,
		FulfillmentType: fulfillment,
		OrderNo:         in.OrderNo,
		Page:            in.Page,
	})
	if err != nil {
		return pagination.Result[Detail]{}, fmt.Errorf("查询订单列表失败: %w", err)
	}
	if len(orders) == 0 {
		return pagination.NewResult([]Detail{}, total, in.Page), nil
	}

	orderIDs := make([]int64, 0, len(orders))
	for i := range orders {
		orderIDs = append(orderIDs, orders[i].ID)
	}
	itemsMap, err := s.repo.ListItemsByOrderIDs(ctx, orderIDs)
	if err != nil {
		return pagination.Result[Detail]{}, fmt.Errorf("批量查询订单明细失败: %w", err)
	}

	details := make([]Detail, 0, len(orders))
	for i := range orders {
		o := orders[i]
		details = append(details, Detail{
			Order: &o,
			Items: itemsMap[o.ID],
		})
	}
	return pagination.NewResult(details, total, in.Page), nil
}

func buildStockDeltas(items []OrderItem, sign int) []catalog.StockDelta {
	deltas := make([]catalog.StockDelta, 0, len(items))
	for _, item := range items {
		deltas = append(deltas, catalog.StockDelta{
			ProductID: item.ProductID,
			Delta:     item.Quantity * sign,
		})
	}
	return deltas
}
