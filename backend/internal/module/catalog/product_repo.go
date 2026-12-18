package catalog

import (
	"context"
	"strings"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// ProductListFilter 定义商品分页筛选与排序条件。
type ProductListFilter struct {
	CategoryID  *int64
	Keyword     string
	Status      ProductStatus
	OnlyVisible bool
	Sort        string
	Page        pagination.Query
}

// ProductRepo 封装 products 表的数据访问。
type ProductRepo struct {
	db *gorm.DB
}

func NewProductRepo(db *gorm.DB) *ProductRepo {
	return &ProductRepo{db: db}
}

func (r *ProductRepo) WithTx(tx *gorm.DB) *ProductRepo {
	return &ProductRepo{db: tx}
}

func (r *ProductRepo) Create(ctx context.Context, p *Product) error {
	return r.db.WithContext(ctx).Create(p).Error
}

// UpdateInfo 仅更新商品基础资料与价格，不覆盖库存、销量与封面图路径。
func (r *ProductRepo) UpdateInfo(ctx context.Context, p *Product) error {
	return r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id = ?", p.ID).
		Updates(map[string]any{
			"category_id": p.CategoryID,
			"name":        p.Name,
			"description": p.Description,
			"price_cents": p.PriceCents,
			"status":      p.Status,
		}).Error
}

func (r *ProductRepo) UpdateCoverPath(ctx context.Context, id int64, coverPath string) error {
	return r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id = ?", id).
		Update("cover_path", coverPath).Error
}

// AdjustStock 原子增减商品库存，条件校验 stock + delta >= 0 防止出现负库存。
func (r *ProductRepo) AdjustStock(ctx context.Context, id int64, delta int) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id = ? AND stock + ? >= 0", id, delta).
		Update("stock", gorm.Expr("stock + ?", delta))
	return res.RowsAffected == 1, res.Error
}

func (r *ProductRepo) FindByID(ctx context.Context, id int64) (*Product, error) {
	var p Product
	if err := r.db.WithContext(ctx).First(&p, id).Error; err != nil {
		return nil, err
	}
	return &p, nil
}

// FindVisibleByID 查询对 C 端可见的单个商品（商品在售且所属分类启用）。
func (r *ProductRepo) FindVisibleByID(ctx context.Context, id int64) (*Product, error) {
	var p Product
	err := r.db.WithContext(ctx).
		Joins("JOIN categories ON categories.id = products.category_id").
		Where("products.id = ? AND products.status = ? AND categories.status = ?", id, ProductStatusOnSale, CategoryStatusActive).
		First(&p).Error
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *ProductRepo) FindIDs(ctx context.Context, ids []int64) ([]int64, error) {
	var found []int64
	err := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id IN ?", ids).
		Pluck("id", &found).Error
	return found, err
}

func (r *ProductRepo) BatchUpdateStatus(ctx context.Context, ids []int64, status ProductStatus) (int64, error) {
	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id IN ?", ids).
		Update("status", status)
	return res.RowsAffected, res.Error
}

// List 按条件分页查询商品列表。
func (r *ProductRepo) List(ctx context.Context, filter ProductListFilter) ([]Product, int64, error) {
	query := r.db.WithContext(ctx).Model(&Product{})

	if filter.OnlyVisible {
		query = query.
			Joins("JOIN categories ON categories.id = products.category_id").
			Where("products.status = ? AND categories.status = ?", ProductStatusOnSale, CategoryStatusActive)
	} else if filter.Status != "" {
		query = query.Where("products.status = ?", filter.Status)
	}

	if filter.CategoryID != nil {
		query = query.Where("products.category_id = ?", *filter.CategoryID)
	}
	if strx.HasText(filter.Keyword) {
		pattern := "%" + strx.EscapeLike(strings.ToLower(strings.TrimSpace(filter.Keyword))) + "%"
		query = query.Where(`LOWER(products.name) LIKE ? ESCAPE '\' OR LOWER(products.description) LIKE ? ESCAPE '\'`, pattern, pattern)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if total == 0 {
		return []Product{}, 0, nil
	}

	var items []Product
	if err := query.
		Select("products.*").
		Order(productOrderClause(filter.Sort)).
		Scopes(pagination.Scope(filter.Page)).
		Find(&items).Error; err != nil {
		return nil, 0, err
	}
	return items, total, nil
}

func productOrderClause(sort string) string {
	switch sort {
	case "price_asc":
		return "products.price_cents ASC, products.id DESC"
	case "price_desc":
		return "products.price_cents DESC, products.id DESC"
	case "sales_desc":
		return "products.sales_count DESC, products.id DESC"
	default:
		return "products.id DESC"
	}
}
