package catalog

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/filestore"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
)

const (
	ProductNameMaxLen = 80
	ProductDescMaxLen = 500
)

type ListProductsInput struct {
	CategoryID    *int64
	Keyword       string
	Status        string
	MaxStock      *int
	MaxPriceCents *int64
	Sort          string
	OnlyVisible   bool
	Page          pagination.Query
}

type CreateProductInput struct {
	CategoryID  int64
	Name        string
	Description string
	PriceCents  int64
	Stock       int
	Status      string
}

type UpdateProductInput struct {
	ID          int64
	CategoryID  int64
	Name        string
	Description string
	PriceCents  int64
	Status      string
}

// CoverReferenceChecker 用于在清理旧商品封面文件前检查是否仍被历史订单快照引用。
type CoverReferenceChecker interface {
	IsCoverPathReferenced(ctx context.Context, coverPath string) (bool, error)
}

// ProductService 封装商品查询、维护、封面图上传、批量上下架及原子库存调整逻辑。
type ProductService struct {
	db           *gorm.DB
	products     *ProductRepo
	categories   *CategoryRepo
	store        *filestore.LocalStore
	coverChecker CoverReferenceChecker
}

func NewProductService(
	db *gorm.DB,
	products *ProductRepo,
	categories *CategoryRepo,
	store *filestore.LocalStore,
	coverChecker CoverReferenceChecker,
) *ProductService {
	return &ProductService{
		db:           db,
		products:     products,
		categories:   categories,
		store:        store,
		coverChecker: coverChecker,
	}
}

func (s *ProductService) List(ctx context.Context, in ListProductsInput) (pagination.Result[Product], error) {
	var status ProductStatus
	if !in.OnlyVisible && strings.TrimSpace(in.Status) != "" {
		parsed, err := parseProductStatus(in.Status, "")
		if err != nil {
			return pagination.Result[Product]{}, err
		}
		status = parsed
	}

	var maxStock *int
	if !in.OnlyVisible && in.MaxStock != nil {
		if *in.MaxStock < 0 {
			return pagination.Result[Product]{}, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "max_stock",
				Message: "必须大于或等于 0",
			})
		}
		maxStock = in.MaxStock
	}

	var maxPrice *int64
	if in.MaxPriceCents != nil {
		if *in.MaxPriceCents < 0 {
			return pagination.Result[Product]{}, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "max_price_cents",
				Message: "必须大于或等于 0",
			})
		}
		maxPrice = in.MaxPriceCents
	}

	sort, err := parseProductSort(in.Sort)
	if err != nil {
		return pagination.Result[Product]{}, err
	}

	items, total, err := s.products.List(ctx, ProductListFilter{
		CategoryID:    in.CategoryID,
		Keyword:       in.Keyword,
		Status:        status,
		MaxStock:      maxStock,
		MaxPriceCents: maxPrice,
		OnlyVisible:   in.OnlyVisible,
		Sort:          sort,
		Page:          in.Page,
	})
	if err != nil {
		return pagination.Result[Product]{}, fmt.Errorf("查询商品列表失败: %w", err)
	}
	return pagination.NewResult(items, total, in.Page), nil
}

func (s *ProductService) GetByID(ctx context.Context, id int64, onlyVisible bool) (*Product, error) {
	var (
		p   *Product
		err error
	)
	if onlyVisible {
		p, err = s.products.FindVisibleByID(ctx, id)
	} else {
		p, err = s.products.FindByID(ctx, id)
	}
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(PRODUCT_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询商品详情失败: %w", err)
	}
	return p, nil
}

func (s *ProductService) Create(ctx context.Context, in CreateProductInput) (*Product, error) {
	name, desc, err := validateProductText(in.Name, in.Description)
	if err != nil {
		return nil, err
	}
	if in.PriceCents < 0 {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "price_cents",
			Message: "不能小于 0",
		})
	}
	if in.Stock < 0 {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "stock",
			Message: "不能小于 0",
		})
	}
	status, err := parseProductStatus(in.Status, ProductStatusOnSale)
	if err != nil {
		return nil, err
	}

	if _, err := s.categories.FindByID(ctx, in.CategoryID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, bizerr.New(CATEGORY_NOT_FOUND)
		}
		return nil, fmt.Errorf("查询商品分类失败: %w", err)
	}

	p := &Product{
		CategoryID:  in.CategoryID,
		Name:        name,
		Description: desc,
		CoverPath:   "",
		PriceCents:  in.PriceCents,
		Stock:       in.Stock,
		SalesCount:  0,
		Status:      status,
	}
	if err := s.products.Create(ctx, p); err != nil {
		if errors.Is(err, gorm.ErrForeignKeyViolated) {
			return nil, bizerr.New(CATEGORY_NOT_FOUND)
		}
		return nil, fmt.Errorf("创建商品失败: %w", err)
	}
	return p, nil
}

// Update 仅更新商品基础信息、分类、价格与上下架状态，不覆盖库存与封面路径。
func (s *ProductService) Update(ctx context.Context, in UpdateProductInput) (*Product, error) {
	name, desc, err := validateProductText(in.Name, in.Description)
	if err != nil {
		return nil, err
	}
	if in.PriceCents < 0 {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "price_cents",
			Message: "不能小于 0",
		})
	}

	var updated *Product
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txProducts := s.products.WithTx(tx)
		p, err := txProducts.FindByID(ctx, in.ID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return bizerr.New(PRODUCT_NOT_FOUND)
			}
			return fmt.Errorf("查询商品失败: %w", err)
		}

		status, err := parseProductStatus(in.Status, p.Status)
		if err != nil {
			return err
		}

		if in.CategoryID != p.CategoryID {
			if _, err := s.categories.WithTx(tx).FindByID(ctx, in.CategoryID); err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return bizerr.New(CATEGORY_NOT_FOUND)
				}
				return fmt.Errorf("查询商品分类失败: %w", err)
			}
		}

		p.CategoryID = in.CategoryID
		p.Name = name
		p.Description = desc
		p.PriceCents = in.PriceCents
		p.Status = status
		if err := txProducts.UpdateInfo(ctx, p); err != nil {
			if errors.Is(err, gorm.ErrForeignKeyViolated) {
				return bizerr.New(CATEGORY_NOT_FOUND)
			}
			return fmt.Errorf("更新商品失败: %w", err)
		}
		updated = p
		return nil
	})
	if err != nil {
		return nil, err
	}
	return updated, nil
}

func validateProductText(rawName, rawDesc string) (string, string, error) {
	name := strings.TrimSpace(rawName)
	if name == "" {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "name",
			Message: "不能为空",
		})
	}
	if utf8.RuneCountInString(name) > ProductNameMaxLen {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "name",
			Message: fmt.Sprintf("不能超过 %d 个字符", ProductNameMaxLen),
		})
	}

	desc := strings.TrimSpace(rawDesc)
	if utf8.RuneCountInString(desc) > ProductDescMaxLen {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "description",
			Message: fmt.Sprintf("不能超过 %d 个字符", ProductDescMaxLen),
		})
	}
	return name, desc, nil
}

func parseProductStatus(raw string, fallback ProductStatus) (ProductStatus, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		if fallback == "" {
			return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "status",
				Message: "不能为空",
			})
		}
		return fallback, nil
	}
	status := ProductStatus(trimmed)
	if status != ProductStatusOnSale && status != ProductStatusOffSale {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: ON_SALE OFF_SALE",
		})
	}
	return status, nil
}

func parseProductSort(raw string) (string, error) {
	sort := strings.TrimSpace(raw)
	switch sort {
	case "", "newest", "price_asc", "price_desc", "sales_desc":
		return sort, nil
	default:
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "sort",
			Message: "必须是以下取值之一: newest price_asc price_desc sales_desc",
		})
	}
}
