package order

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/address"
	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

const (
	orderRemarkMaxLen       = 120
	orderIdempotencyMaxLen  = 64
	orderRecipientMaxLen    = 32
	orderDirectItemsMaxLen  = 50
	orderCompleteBatchLimit = 50
	orderSchedulerBatchSize = 50
)

var pickupPhoneRegex = regexp.MustCompile(`^1[3-9]\d{9}$`)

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
	}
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

		if o.Status == StatusPaid {
			if o.TotalAmountCents > 0 {
				matched, err := s.wallets.MatchOrderPayIdempotencyTx(ctx, tx, accountID, o.OrderNo, key)
				if err != nil {
					return err
				}
				if matched {
					detail = &Detail{Order: o, Items: items}
					return nil
				}
			}
			return bizerr.New(ORDER_STATUS_INVALID)
		}
		if o.Status != StatusPendingPayment {
			return bizerr.New(ORDER_STATUS_INVALID)
		}

		now := timex.NowUTC()
		if now.After(o.PayExpiresAt) {
			return bizerr.New(ORDER_PAY_EXPIRED)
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
		ok, err := txRepo.MarkPaid(ctx, o, now, autoCompleteAt)
		if err != nil {
			return fmt.Errorf("更新订单支付状态失败: %w", err)
		}
		if !ok {
			return bizerr.New(ORDER_STATUS_INVALID)
		}

		txProducts := s.products.WithTx(tx)
		for _, item := range items {
			if err := txProducts.AdjustSales(ctx, item.ProductID, item.Quantity); err != nil {
				return fmt.Errorf("累加商品销量失败: %w", err)
			}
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

// List 分页筛选订单列表，并通过单次批量查询装配订单明细。
func (s *Service) List(ctx context.Context, in ListInput) (pagination.Result[Detail], error) {
	if in.AccountID != nil {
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

type fulfillmentSnapshot struct {
	recipientName  string
	recipientPhone string
	building       string
	room           string
	pickupCode     string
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
	var totalAmount int64
	totalCount := 0

	for _, t := range targets {
		p, ok := productMap[t.ProductID]
		if !ok {
			return nil, 0, 0, bizerr.New(catalog.PRODUCT_NOT_FOUND)
		}

		deducted, err := txProducts.DeductStockIfVisible(ctx, t.ProductID, t.Quantity)
		if err != nil {
			return nil, 0, 0, fmt.Errorf("扣减商品库存失败: %w", err)
		}
		if !deducted {
			return nil, 0, 0, bizerr.New(catalog.INSUFFICIENT_STOCK)
		}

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
	return orderItems, totalAmount, totalCount, nil
}

func generatePickupCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", fmt.Errorf("生成自提取货码失败: %w", err)
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}

func normalizeDirectItems(raw []DirectItemInput) ([]DirectItemInput, error) {
	if len(raw) == 0 {
		return nil, bizerr.New(ORDER_EMPTY_ITEMS)
	}
	if len(raw) > orderDirectItemsMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "items",
			Message: fmt.Sprintf("单次最多结算 %d 种商品", orderDirectItemsMaxLen),
		})
	}

	merged := make(map[int64]int, len(raw))
	for _, item := range raw {
		if item.ProductID <= 0 {
			return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "无效的商品 ID")
		}
		if item.Quantity < 1 {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "quantity",
				Message: "必须大于或等于 1",
			})
		}
		nextQty := merged[item.ProductID] + item.Quantity
		if nextQty > cart.MaxItemQuantity {
			return nil, bizerr.New(cart.QUANTITY_LIMIT_EXCEEDED)
		}
		merged[item.ProductID] = nextQty
	}

	items := make([]DirectItemInput, 0, len(merged))
	for pid, qty := range merged {
		items = append(items, DirectItemInput{ProductID: pid, Quantity: qty})
	}
	sort.Slice(items, func(i, j int) bool { return items[i].ProductID < items[j].ProductID })
	return items, nil
}

func validatePickupContact(rawName, rawPhone string) (string, string, error) {
	name := strings.TrimSpace(rawName)
	if name == "" {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_name",
			Message: "到店自提必须填写联系人姓名",
		})
	}
	if utf8.RuneCountInString(name) > orderRecipientMaxLen {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_name",
			Message: fmt.Sprintf("不能超过 %d 个字符", orderRecipientMaxLen),
		})
	}
	phone := strings.TrimSpace(rawPhone)
	if !pickupPhoneRegex.MatchString(phone) {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_phone",
			Message: "请输入有效的 11 位手机号码",
		})
	}
	return name, phone, nil
}

func normalizeIdempotencyKey(raw string) (string, error) {
	key := strings.TrimSpace(raw)
	if key == "" {
		return "", bizerr.New(ORDER_IDEMPOTENCY_KEY_REQUIRED)
	}
	if len(key) > orderIdempotencyMaxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "idempotency_key",
			Message: fmt.Sprintf("长度不能超过 %d 个字符", orderIdempotencyMaxLen),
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

func hashCreateRequest(
	source Source,
	fulfillment FulfillmentType,
	addressID *int64,
	name, phone, remark string,
	items []DirectItemInput,
) string {
	var b strings.Builder
	fmt.Fprintf(&b, "%s|%s|%s|%s|%s|", source, fulfillment, name, phone, remark)
	if addressID != nil {
		fmt.Fprintf(&b, "%d|", *addressID)
	} else {
		b.WriteString("0|")
	}
	for _, it := range items {
		fmt.Fprintf(&b, "%d:%d,", it.ProductID, it.Quantity)
	}
	sum := sha256.Sum256([]byte(b.String()))
	return hex.EncodeToString(sum[:])
}

func parseSource(raw string) (Source, error) {
	s := Source(strings.TrimSpace(raw))
	if s != SourceCart && s != SourceDirect {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "source",
			Message: "必须是以下取值之一: CART DIRECT",
		})
	}
	return s, nil
}

func parseFulfillmentType(raw string) (FulfillmentType, error) {
	f := FulfillmentType(strings.TrimSpace(raw))
	if f != FulfillmentDelivery && f != FulfillmentPickup {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "fulfillment_type",
			Message: "必须是以下取值之一: DELIVERY PICKUP",
		})
	}
	return f, nil
}

func parseOptionalFulfillmentType(raw string) (FulfillmentType, error) {
	if strings.TrimSpace(raw) == "" {
		return "", nil
	}
	return parseFulfillmentType(raw)
}

func parseOrderStatus(raw string) (Status, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	s := Status(trimmed)
	switch s {
	case StatusPendingPayment, StatusPaid, StatusCompleted, StatusCancelled:
		return s, nil
	default:
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: PENDING_PAYMENT PAID COMPLETED CANCELLED",
		})
	}
}

func ensureActiveCustomer(ctx context.Context, accounts *account.Repo, accountID int64) error {
	acc, err := accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return bizerr.New(account.ACCOUNT_NOT_FOUND)
		}
		return fmt.Errorf("查询账号失败: %w", err)
	}
	if acc.AccountType != pkgauth.AccountTypeUser {
		return bizerr.New(account.ACCOUNT_NOT_FOUND)
	}
	if !acc.IsActive() {
		return bizerr.New(account.ACCOUNT_DISABLED)
	}
	return nil
}
