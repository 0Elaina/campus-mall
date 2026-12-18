package cart

import (
	"context"
	"errors"
	"fmt"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
)

const (
	MaxCartItems    = 50
	MaxItemQuantity = 99
)

// ComputedItem 表示结合实时商品状态计算后的单条购物车项。
type ComputedItem struct {
	Detail            ItemDetail
	SubtotalCents     int64
	Available         bool
	UnavailableReason string
}

// CartSnapshot 表示完整的购物车实时视图与可结算汇总。
type CartSnapshot struct {
	Items               []ComputedItem
	TotalItems          int
	TotalQuantity       int
	UnavailableCount    int
	SelectedQuantity    int
	SelectedAmountCents int64
	AllSelected         bool
}

// Service 封装 C 端购物车维护与跨模块结算协作能力。
type Service struct {
	db       *gorm.DB
	repo     *Repo
	accounts *account.Repo
	products *catalog.ProductRepo
}

func NewService(db *gorm.DB, repo *Repo, accounts *account.Repo, products *catalog.ProductRepo) *Service {
	return &Service{
		db:       db,
		repo:     repo,
		accounts: accounts,
		products: products,
	}
}

// GetCart 查询当前用户的完整购物车，实时关联商品价格、库存与上下架状态。
func (s *Service) GetCart(ctx context.Context, accountID int64) (*CartSnapshot, error) {
	if err := ensureActiveCustomer(ctx, s.accounts, accountID); err != nil {
		return nil, err
	}
	details, err := s.repo.ListDetailsByAccount(ctx, accountID, false)
	if err != nil {
		return nil, fmt.Errorf("查询购物车失败: %w", err)
	}
	return buildCartSnapshot(details), nil
}

// AddItem 加购商品（数量累加并默认勾选），实时校验商品可见性、单车种类上限与库存。
func (s *Service) AddItem(ctx context.Context, accountID, productID int64, quantity int) (*CartSnapshot, error) {
	if err := validateQuantity(quantity); err != nil {
		return nil, err
	}

	var snapshot *CartSnapshot
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		p, err := s.products.WithTx(tx).FindVisibleByID(ctx, productID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(catalog.PRODUCT_NOT_FOUND)
			}
			return fmt.Errorf("查询商品失败: %w", err)
		}

		txRepo := s.repo.WithTx(tx)
		existing, err := txRepo.FindByAccountAndProduct(ctx, accountID, productID)
		switch {
		case err == nil:
			targetQty := existing.Quantity + quantity
			if targetQty > MaxItemQuantity {
				return bizerr.New(QUANTITY_LIMIT_EXCEEDED)
			}
			if targetQty > p.Stock {
				return bizerr.New(catalog.INSUFFICIENT_STOCK)
			}
			if err := txRepo.UpdateQuantityAndSelect(ctx, existing, targetQty); err != nil {
				return fmt.Errorf("更新购物车数量失败: %w", err)
			}
		case errors.Is(err, gorm.ErrRecordNotFound):
			count, err := txRepo.CountByAccount(ctx, accountID)
			if err != nil {
				return fmt.Errorf("统计购物车数量失败: %w", err)
			}
			if count >= MaxCartItems {
				return bizerr.New(CART_LIMIT_EXCEEDED)
			}
			if quantity > p.Stock {
				return bizerr.New(catalog.INSUFFICIENT_STOCK)
			}
			if err := txRepo.Create(ctx, &CartItem{
				AccountID: accountID,
				ProductID: productID,
				Quantity:  quantity,
				Selected:  true,
			}); err != nil {
				return fmt.Errorf("添加购物车商品失败: %w", err)
			}
		default:
			return fmt.Errorf("查询购物车条目失败: %w", err)
		}

		details, err := txRepo.ListDetailsByAccount(ctx, accountID, false)
		if err != nil {
			return fmt.Errorf("查询购物车失败: %w", err)
		}
		snapshot = buildCartSnapshot(details)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return snapshot, nil
}

// UpdateQuantity 直接设置购物车中指定商品的数量（>= 1），实时校验在售与库存。
func (s *Service) UpdateQuantity(ctx context.Context, accountID, productID int64, quantity int) (*CartSnapshot, error) {
	if err := validateQuantity(quantity); err != nil {
		return nil, err
	}

	var snapshot *CartSnapshot
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		existing, err := txRepo.FindByAccountAndProduct(ctx, accountID, productID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(CART_ITEM_NOT_FOUND)
			}
			return fmt.Errorf("查询购物车条目失败: %w", err)
		}

		p, err := s.products.WithTx(tx).FindVisibleByID(ctx, productID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(catalog.PRODUCT_NOT_FOUND)
			}
			return fmt.Errorf("查询商品失败: %w", err)
		}
		if quantity > p.Stock {
			return bizerr.New(catalog.INSUFFICIENT_STOCK)
		}

		if err := txRepo.UpdateQuantity(ctx, existing, quantity); err != nil {
			return fmt.Errorf("修改购物车数量失败: %w", err)
		}

		details, err := txRepo.ListDetailsByAccount(ctx, accountID, false)
		if err != nil {
			return fmt.Errorf("查询购物车失败: %w", err)
		}
		snapshot = buildCartSnapshot(details)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return snapshot, nil
}

// UpdateSelected 批量勾选或取消勾选购物车条目（支持指定 product_ids 或 all 全选/全不选）。
func (s *Service) UpdateSelected(ctx context.Context, accountID int64, rawProductIDs []string, all, selected bool) (*CartSnapshot, error) {
	var productIDs []int64
	if !all {
		parsed, err := idparse.ParseSlice(rawProductIDs, MaxCartItems)
		if err != nil {
			return nil, err
		}
		productIDs = parsed
	}

	var snapshot *CartSnapshot
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		if !all {
			found, err := txRepo.FindProductIDsByAccount(ctx, accountID, productIDs)
			if err != nil {
				return fmt.Errorf("校验购物车商品失败: %w", err)
			}
			if len(found) != len(productIDs) {
				return bizerr.New(CART_ITEM_NOT_FOUND)
			}
		}

		if _, err := txRepo.BatchUpdateSelected(ctx, accountID, productIDs, selected); err != nil {
			return fmt.Errorf("更新勾选状态失败: %w", err)
		}

		details, err := txRepo.ListDetailsByAccount(ctx, accountID, false)
		if err != nil {
			return fmt.Errorf("查询购物车失败: %w", err)
		}
		snapshot = buildCartSnapshot(details)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return snapshot, nil
}

// RemoveItems 批量移除购物车指定商品（单条操作传单元素列表）。
func (s *Service) RemoveItems(ctx context.Context, accountID int64, rawProductIDs []string) (*CartSnapshot, error) {
	productIDs, err := idparse.ParseSlice(rawProductIDs, MaxCartItems)
	if err != nil {
		return nil, err
	}

	var snapshot *CartSnapshot
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}

		txRepo := s.repo.WithTx(tx)
		found, err := txRepo.FindProductIDsByAccount(ctx, accountID, productIDs)
		if err != nil {
			return fmt.Errorf("校验购物车商品失败: %w", err)
		}
		if len(found) != len(productIDs) {
			return bizerr.New(CART_ITEM_NOT_FOUND)
		}

		if _, err := txRepo.DeleteByProducts(ctx, accountID, productIDs); err != nil {
			return fmt.Errorf("移除购物车商品失败: %w", err)
		}

		details, err := txRepo.ListDetailsByAccount(ctx, accountID, false)
		if err != nil {
			return fmt.Errorf("查询购物车失败: %w", err)
		}
		snapshot = buildCartSnapshot(details)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return snapshot, nil
}

// Clear 清空当前用户的全部购物车条目。
func (s *Service) Clear(ctx context.Context, accountID int64) (*CartSnapshot, error) {
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := ensureActiveCustomer(ctx, s.accounts.WithTx(tx), accountID); err != nil {
			return err
		}
		if _, err := s.repo.WithTx(tx).DeleteAllByAccount(ctx, accountID); err != nil {
			return fmt.Errorf("清空购物车失败: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return buildCartSnapshot(nil), nil
}

// LoadSelectedForOrderTx 在调用方事务内读取当前用户已勾选且可购的购物车明细，供订单结算使用。
func (s *Service) LoadSelectedForOrderTx(ctx context.Context, tx *gorm.DB, accountID int64) ([]ItemDetail, error) {
	if tx == nil {
		return nil, errors.New("数据库事务连接不能为空")
	}
	details, err := s.repo.WithTx(tx).ListDetailsByAccount(ctx, accountID, true)
	if err != nil {
		return nil, fmt.Errorf("查询待结算购物车商品失败: %w", err)
	}
	available := make([]ItemDetail, 0, len(details))
	for _, d := range details {
		if ok, _ := evaluateItemAvailability(d); ok {
			available = append(available, d)
		}
	}
	return available, nil
}

// DeleteProductsTx 在调用方事务内移除指定商品的购物车条目，供下单成功后清理已购商品。
func (s *Service) DeleteProductsTx(ctx context.Context, tx *gorm.DB, accountID int64, productIDs []int64) error {
	if tx == nil {
		return errors.New("数据库事务连接不能为空")
	}
	if len(productIDs) == 0 {
		return nil
	}
	if _, err := s.repo.WithTx(tx).DeleteByProducts(ctx, accountID, productIDs); err != nil {
		return fmt.Errorf("清理已下单购物车条目失败: %w", err)
	}
	return nil
}

func buildCartSnapshot(details []ItemDetail) *CartSnapshot {
	items := make([]ComputedItem, 0, len(details))
	totalQty := 0
	unavailableCount := 0
	selectedQty := 0
	var selectedAmount int64
	selectedAllCount := 0

	for _, d := range details {
		available, reason := evaluateItemAvailability(d)
		subtotal := d.PriceCents * int64(d.Quantity)

		items = append(items, ComputedItem{
			Detail:            d,
			SubtotalCents:     subtotal,
			Available:         available,
			UnavailableReason: reason,
		})

		totalQty += d.Quantity
		if d.Selected {
			selectedAllCount++
		}
		if !available {
			unavailableCount++
			continue
		}
		if d.Selected {
			selectedQty += d.Quantity
			selectedAmount += subtotal
		}
	}

	return &CartSnapshot{
		Items:               items,
		TotalItems:          len(items),
		TotalQuantity:       totalQty,
		UnavailableCount:    unavailableCount,
		SelectedQuantity:    selectedQty,
		SelectedAmountCents: selectedAmount,
		AllSelected:         len(items) > 0 && selectedAllCount == len(items),
	}
}

func evaluateItemAvailability(d ItemDetail) (bool, string) {
	if d.ProductStatus != catalog.ProductStatusOnSale || d.CategoryStatus != catalog.CategoryStatusActive {
		return false, "商品已下架或分类已停用"
	}
	if d.Stock <= 0 {
		return false, "商品已售罄"
	}
	if d.Quantity > d.Stock {
		return false, "商品库存不足"
	}
	return true, ""
}

func validateQuantity(quantity int) error {
	if quantity < 1 {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "quantity",
			Message: "必须大于或等于 1",
		})
	}
	if quantity > MaxItemQuantity {
		return bizerr.New(QUANTITY_LIMIT_EXCEEDED)
	}
	return nil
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
