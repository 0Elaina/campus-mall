package cart

import (
	"context"

	"gorm.io/gorm"
)

// Repo 封装 cart_items 表的数据访问。
type Repo struct {
	db *gorm.DB
}

func NewRepo(db *gorm.DB) *Repo {
	return &Repo{db: db}
}

func (r *Repo) WithTx(tx *gorm.DB) *Repo {
	return &Repo{db: tx}
}

func (r *Repo) Create(ctx context.Context, item *CartItem) error {
	return r.db.WithContext(ctx).Create(item).Error
}

func (r *Repo) FindByAccountAndProduct(ctx context.Context, accountID, productID int64) (*CartItem, error) {
	var item CartItem
	err := r.db.WithContext(ctx).
		Where("account_id = ? AND product_id = ?", accountID, productID).
		First(&item).Error
	if err != nil {
		return nil, err
	}
	return &item, nil
}

func (r *Repo) CountByAccount(ctx context.Context, accountID int64) (int64, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&CartItem{}).
		Where("account_id = ?", accountID).
		Count(&count).Error
	return count, err
}

func (r *Repo) UpdateQuantity(ctx context.Context, item *CartItem, quantity int) error {
	return r.db.WithContext(ctx).
		Model(item).
		Update("quantity", quantity).Error
}

func (r *Repo) UpdateQuantityAndSelect(ctx context.Context, item *CartItem, quantity int) error {
	return r.db.WithContext(ctx).
		Model(item).
		Updates(map[string]any{
			"quantity": quantity,
			"selected": true,
		}).Error
}

func (r *Repo) FindProductIDsByAccount(ctx context.Context, accountID int64, productIDs []int64) ([]int64, error) {
	var found []int64
	err := r.db.WithContext(ctx).
		Model(&CartItem{}).
		Where("account_id = ? AND product_id IN ?", accountID, productIDs).
		Pluck("product_id", &found).Error
	return found, err
}

func (r *Repo) BatchUpdateSelected(ctx context.Context, accountID int64, productIDs []int64, selected bool) (int64, error) {
	query := r.db.WithContext(ctx).
		Model(&CartItem{}).
		Where("account_id = ?", accountID)
	if len(productIDs) > 0 {
		query = query.Where("product_id IN ?", productIDs)
	}
	res := query.Update("selected", selected)
	return res.RowsAffected, res.Error
}

func (r *Repo) DeleteByProducts(ctx context.Context, accountID int64, productIDs []int64) (int64, error) {
	res := r.db.WithContext(ctx).
		Where("account_id = ? AND product_id IN ?", accountID, productIDs).
		Delete(&CartItem{})
	return res.RowsAffected, res.Error
}

func (r *Repo) DeleteAllByAccount(ctx context.Context, accountID int64) (int64, error) {
	res := r.db.WithContext(ctx).
		Where("account_id = ?", accountID).
		Delete(&CartItem{})
	return res.RowsAffected, res.Error
}

// ListDetailsByAccount 联查购物车条目及商品、分类最新状态，按加购倒序返回。
func (r *Repo) ListDetailsByAccount(ctx context.Context, accountID int64, onlySelected bool) ([]ItemDetail, error) {
	query := r.db.WithContext(ctx).
		Table("cart_items").
		Select(
			"cart_items.id, cart_items.account_id, cart_items.product_id, cart_items.quantity, cart_items.selected, cart_items.updated_at, " +
				"products.name AS product_name, products.cover_path, products.price_cents, products.stock, " +
				"products.status AS product_status, categories.status AS category_status",
		).
		Joins("JOIN products ON products.id = cart_items.product_id").
		Joins("JOIN categories ON categories.id = products.category_id").
		Where("cart_items.account_id = ?", accountID)

	if onlySelected {
		query = query.Where("cart_items.selected = ?", true)
	}

	var items []ItemDetail
	if err := query.Order("cart_items.id DESC").Scan(&items).Error; err != nil {
		return nil, err
	}
	if items == nil {
		items = []ItemDetail{}
	}
	return items, nil
}
