package cart

import (
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
)

// CartItem 对应 cart_items 表，记录用户的加购商品、数量与勾选状态。
type CartItem struct {
	ID        int64     `gorm:"column:id;primaryKey;autoIncrement"`
	AccountID int64     `gorm:"column:account_id;not null"`
	ProductID int64     `gorm:"column:product_id;not null"`
	Quantity  int       `gorm:"column:quantity;not null"`
	Selected  bool      `gorm:"column:selected;not null"`
	CreatedAt time.Time `gorm:"column:created_at;not null"`
	UpdatedAt time.Time `gorm:"column:updated_at;not null"`
}

func (CartItem) TableName() string {
	return "cart_items"
}

// ItemDetail 联查购物车条目、商品实时快照与分类启用状态的只读投影。
type ItemDetail struct {
	ID             int64                  `gorm:"column:id"`
	AccountID      int64                  `gorm:"column:account_id"`
	ProductID      int64                  `gorm:"column:product_id"`
	Quantity       int                    `gorm:"column:quantity"`
	Selected       bool                   `gorm:"column:selected"`
	UpdatedAt      time.Time              `gorm:"column:updated_at"`
	ProductName    string                 `gorm:"column:product_name"`
	CoverPath      string                 `gorm:"column:cover_path"`
	PriceCents     int64                  `gorm:"column:price_cents"`
	Stock          int                    `gorm:"column:stock"`
	ProductStatus  catalog.ProductStatus  `gorm:"column:product_status"`
	CategoryStatus catalog.CategoryStatus `gorm:"column:category_status"`
}
