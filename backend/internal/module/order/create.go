package order

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"sort"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type DirectItemInput struct {
	ProductID int64
	Quantity  int
}

type CreateInput struct {
	AccountID       int64
	Source          string
	FulfillmentType string
	AddressID       *int64
	RecipientName   string
	RecipientPhone  string
	Remark          string
	Items           []DirectItemInput
	IdempotencyKey  string
}

type fulfillmentSnapshot struct {
	recipientName  string
	recipientPhone string
	building       string
	room           string
	pickupCode     string
}

// Create 幂等创建待支付订单（支持 CART 与 DIRECT 两种来源），同事务预扣库存并按需清理购物车。
func (s *Service) Create(ctx context.Context, in CreateInput) (*Detail, error) {
	key, err := normalizeIdempotencyKey(in.IdempotencyKey)
	if err != nil {
		return nil, err
	}
	source, err := parseSource(in.Source)
	if err != nil {
		return nil, err
	}
	fulfillment, err := parseFulfillmentType(in.FulfillmentType)
	if err != nil {
		return nil, err
	}

	remark := strings.TrimSpace(in.Remark)
	if utf8.RuneCountInString(remark) > orderRemarkMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "remark",
			Message: fmt.Sprintf("不能超过 %d 个字符", orderRemarkMaxLen),
		})
	}

	if fulfillment == FulfillmentDelivery && (in.AddressID == nil || *in.AddressID <= 0) {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "address_id",
			Message: "宿舍配送订单必须指定收货地址",
		})
	}

	var pickupName, pickupPhone string
	if fulfillment == FulfillmentPickup {
		pickupName, pickupPhone, err = validatePickupContact(in.RecipientName, in.RecipientPhone)
		if err != nil {
			return nil, err
		}
	}

	var directItems []DirectItemInput
	if source == SourceDirect {
		directItems, err = normalizeDirectItems(in.Items)
		if err != nil {
			return nil, err
		}
	}

	reqHash := hashCreateRequest(source, fulfillment, in.AddressID, pickupName, pickupPhone, remark, directItems)

	var detail *Detail
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), in.AccountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		if existing, err := txRepo.FindByIdempotency(ctx, in.AccountID, key); err == nil {
			if existing.RequestHash != reqHash {
				return bizerr.New(ORDER_IDEMPOTENCY_CONFLICT)
			}
			items, err := txRepo.ListItemsByOrderID(ctx, existing.ID)
			if err != nil {
				return fmt.Errorf("查询订单明细失败: %w", err)
			}
			detail = &Detail{Order: existing, Items: items}
			return nil
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("校验下单幂等记录失败: %w", err)
		}

		if err := s.stores.EnsureOpenTx(ctx, tx); err != nil {
			return err
		}

		snapshot, err := s.resolveFulfillment(ctx, tx, in.AccountID, fulfillment, in.AddressID, pickupName, pickupPhone)
		if err != nil {
			return err
		}

		purchasedItems, cartProductIDs, err := s.loadPurchaseTargets(ctx, tx, in.AccountID, source, directItems)
		if err != nil {
			return err
		}

		orderItems, totalAmount, totalCount, err := s.lockAndBuildItems(ctx, tx, purchasedItems)
		if err != nil {
			return err
		}

		orderNo, err := uuid.NewV7()
		if err != nil {
			return fmt.Errorf("生成订单号失败: %w", err)
		}

		now := timex.NowUTC()
		o := &Order{
			OrderNo:          orderNo.String(),
			AccountID:        in.AccountID,
			FulfillmentType:  fulfillment,
			Status:           StatusPendingPayment,
			TotalAmountCents: totalAmount,
			ItemCount:        totalCount,
			RecipientName:    snapshot.recipientName,
			RecipientPhone:   snapshot.recipientPhone,
			DeliveryBuilding: snapshot.building,
			DeliveryRoom:     snapshot.room,
			PickupCode:       snapshot.pickupCode,
			Remark:           remark,
			IdempotencyKey:   key,
			RequestHash:      reqHash,
			PayExpiresAt:     now.Add(s.cfg.PayTimeout),
		}
		if err := txRepo.Create(ctx, o, orderItems); err != nil {
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return bizerr.New(ORDER_IDEMPOTENCY_CONFLICT)
			}
			return fmt.Errorf("创建订单失败: %w", err)
		}

		if source == SourceCart {
			if err := s.carts.DeleteProductsTx(ctx, tx, in.AccountID, cartProductIDs); err != nil {
				return err
			}
		}

		detail = &Detail{Order: o, Items: orderItems}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return detail, nil
}

func (s *Service) resolveFulfillment(
	ctx context.Context,
	tx *gorm.DB,
	accountID int64,
	fulfillment FulfillmentType,
	addressID *int64,
	pickupName, pickupPhone string,
) (fulfillmentSnapshot, error) {
	if fulfillment == FulfillmentDelivery {
		addr, err := s.addresses.GetOwnedForOrderTx(ctx, tx, accountID, *addressID)
		if err != nil {
			return fulfillmentSnapshot{}, err
		}
		return fulfillmentSnapshot{
			recipientName:  addr.RecipientName,
			recipientPhone: addr.Phone,
			building:       addr.Building,
			room:           addr.Room,
		}, nil
	}

	code, err := generatePickupCode()
	if err != nil {
		return fulfillmentSnapshot{}, err
	}
	return fulfillmentSnapshot{
		recipientName:  pickupName,
		recipientPhone: pickupPhone,
		pickupCode:     code,
	}, nil
}

func (s *Service) loadPurchaseTargets(
	ctx context.Context,
	tx *gorm.DB,
	accountID int64,
	source Source,
	direct []DirectItemInput,
) ([]DirectItemInput, []int64, error) {
	if source == SourceDirect {
		return direct, nil, nil
	}

	details, err := s.carts.LoadSelectedForOrderTx(ctx, tx, accountID)
	if err != nil {
		return nil, nil, err
	}
	if len(details) == 0 {
		return nil, nil, bizerr.New(ORDER_EMPTY_ITEMS)
	}

	targets := make([]DirectItemInput, 0, len(details))
	productIDs := make([]int64, 0, len(details))
	for _, d := range details {
		if d.Quantity > cart.MaxItemQuantity {
			return nil, nil, bizerr.New(cart.QUANTITY_LIMIT_EXCEEDED)
		}
		targets = append(targets, DirectItemInput{
			ProductID: d.ProductID,
			Quantity:  d.Quantity,
		})
		productIDs = append(productIDs, d.ProductID)
	}
	sort.Slice(targets, func(i, j int) bool { return targets[i].ProductID < targets[j].ProductID })
	return targets, productIDs, nil
}

func (s *Service) lockAndBuildItems(
	ctx context.Context,
	tx *gorm.DB,
	targets []DirectItemInput,
) ([]OrderItem, int64, int, error) {
	productIDs := make([]int64, 0, len(targets))
	for _, t := range targets {
		productIDs = append(productIDs, t.ProductID)
	}

	txProducts := s.products.WithTx(tx)
	visibleProducts, err := txProducts.FindVisibleByIDs(ctx, productIDs)
	if err != nil {
		return nil, 0, 0, fmt.Errorf("查询结算商品失败: %w", err)
	}
	productMap := make(map[int64]catalog.Product, len(visibleProducts))
	for _, p := range visibleProducts {
		productMap[p.ID] = p
	}

	orderItems := make([]OrderItem, 0, len(targets))
	stockDeltas := make([]catalog.StockDelta, 0, len(targets))
	var totalAmount int64
	totalCount := 0

	for _, t := range targets {
		p, ok := productMap[t.ProductID]
		if !ok {
			return nil, 0, 0, bizerr.New(catalog.PRODUCT_NOT_FOUND)
		}

		stockDeltas = append(stockDeltas, catalog.StockDelta{
			ProductID: t.ProductID,
			Delta:     t.Quantity,
		})

		subtotal := p.PriceCents * int64(t.Quantity)
		orderItems = append(orderItems, OrderItem{
			ProductID:      p.ID,
			ProductName:    p.Name,
			CoverPath:      p.CoverPath,
			UnitPriceCents: p.PriceCents,
			Quantity:       t.Quantity,
			SubtotalCents:  subtotal,
		})
		totalAmount += subtotal
		totalCount += t.Quantity
	}

	deducted, err := txProducts.DeductStockBatchIfVisible(ctx, stockDeltas)
	if err != nil {
		return nil, 0, 0, fmt.Errorf("批量扣减商品库存失败: %w", err)
	}
	if !deducted {
		return nil, 0, 0, bizerr.New(catalog.INSUFFICIENT_STOCK)
	}
	return orderItems, totalAmount, totalCount, nil
}

func generatePickupCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", fmt.Errorf("生成自提取货码失败: %w", err)
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}
