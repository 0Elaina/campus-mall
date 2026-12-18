package catalog

import (
	"context"
	"errors"
	"sort"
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

// StockDelta 定义批量库存或销量变更中的单品增量。
type StockDelta struct {
	ProductID int64
	Delta     int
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

// UpdateInfo 仅更新商品基础资料与价格，不覆盖库存、销量与封面图路径，并由 GORM 同步回写 UpdatedAt。
func (r *ProductRepo) UpdateInfo(ctx context.Context, p *Product) error {
	return r.db.WithContext(ctx).
		Model(p).
		Updates(map[string]any{
			"category_id": p.CategoryID,
			"name":        p.Name,
			"description": p.Description,
			"price_cents": p.PriceCents,
			"status":      p.Status,
		}).Error
}

func (r *ProductRepo) UpdateCoverPath(ctx context.Context, p *Product, coverPath string) error {
	return r.db.WithContext(ctx).
		Model(p).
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

// DeductStockIfVisible 仅在商品在售、分类启用且库存充足时原子扣减库存，供下单事务使用。
func (r *ProductRepo) DeductStockIfVisible(ctx context.Context, id int64, qty int) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where(
			"id = ? AND status = ? AND stock >= ? AND EXISTS (SELECT 1 FROM categories WHERE categories.id = products.category_id AND categories.status = ?)",
			id, ProductStatusOnSale, qty, CategoryStatusActive,
		).
		Update("stock", gorm.Expr("stock - ?", qty))
	return res.RowsAffected == 1, res.Error
}

// RestoreStock 回补商品库存，供订单取消或超时关单事务使用。
func (r *ProductRepo) RestoreStock(ctx context.Context, id int64, qty int) error {
	return r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id = ?", id).
		Update("stock", gorm.Expr("stock + ?", qty)).Error
}

// AdjustSales 原子增减商品累计销量（保证销量不为负），供订单支付与已付取消事务使用。
func (r *ProductRepo) AdjustSales(ctx context.Context, id int64, delta int) error {
	return r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id = ? AND sales_count + ? >= 0", id, delta).
		Update("sales_count", gorm.Expr("sales_count + ?", delta)).Error
}

// DeductStockBatchIfVisible 批量原子扣减库存，仅当全部商品在售、分类启用且库存充足时成功。
func (r *ProductRepo) DeductStockBatchIfVisible(ctx context.Context, items []StockDelta) (bool, error) {
	ids, merged := normalizeStockDeltas(items)
	if len(ids) == 0 {
		return true, nil
	}
	caseExpr, caseArgs := buildCaseDeltaExpr(merged)
	whereArgs := append([]any{ids, ProductStatusOnSale, CategoryStatusActive}, caseArgs...)

	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where(
			"id IN ? AND status = ? AND EXISTS (SELECT 1 FROM categories WHERE categories.id = products.category_id AND categories.status = ?) AND stock >= "+caseExpr,
			whereArgs...,
		).
		Update("stock", gorm.Expr("stock - "+caseExpr, caseArgs...))
	if res.Error != nil {
		return false, res.Error
	}
	return res.RowsAffected == int64(len(ids)), nil
}

// RestoreStockBatch 批量回补商品库存，供订单取消或超时关单事务使用。
func (r *ProductRepo) RestoreStockBatch(ctx context.Context, items []StockDelta) error {
	ids, merged := normalizeStockDeltas(items)
	if len(ids) == 0 {
		return nil
	}
	caseExpr, caseArgs := buildCaseDeltaExpr(merged)
	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id IN ?", ids).
		Update("stock", gorm.Expr("stock + "+caseExpr, caseArgs...))
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected != int64(len(ids)) {
		return errors.New("批量回补商品库存影响行数异常")
	}
	return nil
}

// AdjustSalesBatch 批量原子增减商品累计销量（保证销量不为负）。
func (r *ProductRepo) AdjustSalesBatch(ctx context.Context, items []StockDelta) error {
	ids, merged := normalizeStockDeltas(items)
	if len(ids) == 0 {
		return nil
	}
	caseExpr, caseArgs := buildCaseDeltaExpr(merged)
	whereArgs := append([]any{ids}, caseArgs...)
	res := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("id IN ? AND sales_count + "+caseExpr+" >= 0", whereArgs...).
		Update("sales_count", gorm.Expr("sales_count + "+caseExpr, caseArgs...))
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected != int64(len(ids)) {
		return errors.New("批量更新商品销量影响行数异常")
	}
	return nil
}

func normalizeStockDeltas(items []StockDelta) ([]int64, []StockDelta) {
	if len(items) == 0 {
		return nil, nil
	}
	acc := make(map[int64]int, len(items))
	for _, it := range items {
		if it.ProductID <= 0 || it.Delta == 0 {
			continue
		}
		acc[it.ProductID] += it.Delta
	}
	ids := make([]int64, 0, len(acc))
	for id, delta := range acc {
		if delta != 0 {
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 {
		return nil, nil
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })

	merged := make([]StockDelta, 0, len(ids))
	for _, id := range ids {
		merged = append(merged, StockDelta{ProductID: id, Delta: acc[id]})
	}
	return ids, merged
}

func buildCaseDeltaExpr(items []StockDelta) (string, []any) {
	var b strings.Builder
	args := make([]any, 0, len(items)*2)
	b.WriteString("(CASE id")
	for _, it := range items {
		b.WriteString(" WHEN ? THEN ?")
		args = append(args, it.ProductID, it.Delta)
	}
	b.WriteString(" ELSE 0 END)")
	return b.String(), args
}

// FindVisibleByIDs 批量查询对 C 端可见的商品列表（商品在售且所属分类启用）。
func (r *ProductRepo) FindVisibleByIDs(ctx context.Context, ids []int64) ([]Product, error) {
	if len(ids) == 0 {
		return []Product{}, nil
	}
	var items []Product
	err := r.db.WithContext(ctx).
		Joins("JOIN categories ON categories.id = products.category_id").
		Where("products.id IN ? AND products.status = ? AND categories.status = ?", ids, ProductStatusOnSale, CategoryStatusActive).
		Find(&items).Error
	if err != nil {
		return nil, err
	}
	return items, nil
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
