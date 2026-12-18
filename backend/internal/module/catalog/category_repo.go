package catalog

import (
	"context"

	"gorm.io/gorm"
)

// CategoryRepo 封装 categories 表的数据访问。
type CategoryRepo struct {
	db *gorm.DB
}

func NewCategoryRepo(db *gorm.DB) *CategoryRepo {
	return &CategoryRepo{db: db}
}

func (r *CategoryRepo) WithTx(tx *gorm.DB) *CategoryRepo {
	return &CategoryRepo{db: tx}
}

func (r *CategoryRepo) Create(ctx context.Context, cat *Category) error {
	return r.db.WithContext(ctx).Create(cat).Error
}

func (r *CategoryRepo) Update(ctx context.Context, cat *Category) (bool, error) {
	res := r.db.WithContext(ctx).
		Model(cat).
		Updates(map[string]any{
			"name":       cat.Name,
			"sort_order": cat.SortOrder,
			"status":     cat.Status,
		})
	return res.RowsAffected == 1, res.Error
}

func (r *CategoryRepo) Delete(ctx context.Context, id int64) (bool, error) {
	res := r.db.WithContext(ctx).Delete(&Category{}, id)
	return res.RowsAffected == 1, res.Error
}

func (r *CategoryRepo) FindByID(ctx context.Context, id int64) (*Category, error) {
	var cat Category
	if err := r.db.WithContext(ctx).First(&cat, id).Error; err != nil {
		return nil, err
	}
	return &cat, nil
}

// List 查询分类列表，按 sort_order 升序、id 升序排列。
func (r *CategoryRepo) List(ctx context.Context, onlyActive bool) ([]Category, error) {
	query := r.db.WithContext(ctx).Model(&Category{})
	if onlyActive {
		query = query.Where("status = ?", CategoryStatusActive)
	}
	var items []Category
	if err := query.Order("sort_order ASC, id ASC").Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

// HasProducts 判断指定分类下是否仍存在关联商品。
func (r *CategoryRepo) HasProducts(ctx context.Context, categoryID int64) (bool, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&Product{}).
		Where("category_id = ?", categoryID).
		Limit(1).
		Count(&count).Error; err != nil {
		return false, err
	}
	return count > 0, nil
}
