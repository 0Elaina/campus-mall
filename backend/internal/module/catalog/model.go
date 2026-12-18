package catalog

import "time"

// CategoryStatus 表示商品分类的启用状态。
type CategoryStatus string

const (
	CategoryStatusActive   CategoryStatus = "ACTIVE"
	CategoryStatusDisabled CategoryStatus = "DISABLED"
)

// ProductStatus 表示商品的上架状态。
type ProductStatus string

const (
	ProductStatusOnSale  ProductStatus = "ON_SALE"
	ProductStatusOffSale ProductStatus = "OFF_SALE"
)

// Category 对应 categories 表，单级扁平分类。
type Category struct {
	ID        int64          `gorm:"column:id;primaryKey;autoIncrement"`
	Name      string         `gorm:"column:name;uniqueIndex;not null"`
	SortOrder int            `gorm:"column:sort_order;not null"`
	Status    CategoryStatus `gorm:"column:status;not null"`
	CreatedAt time.Time      `gorm:"column:created_at;not null"`
	UpdatedAt time.Time      `gorm:"column:updated_at;not null"`
}

func (Category) TableName() string {
	return "categories"
}

// Product 对应 products 表，单规格标品商品；PriceCents 单位为分，CoverPath 存相对路径。
type Product struct {
	ID          int64         `gorm:"column:id;primaryKey;autoIncrement"`
	CategoryID  int64         `gorm:"column:category_id;not null"`
	Name        string        `gorm:"column:name;not null"`
	Description string        `gorm:"column:description;not null"`
	CoverPath   string        `gorm:"column:cover_path;not null"`
	PriceCents  int64         `gorm:"column:price_cents;not null"`
	Stock       int           `gorm:"column:stock;not null"`
	SalesCount  int           `gorm:"column:sales_count;not null"`
	Status      ProductStatus `gorm:"column:status;not null"`
	CreatedAt   time.Time     `gorm:"column:created_at;not null"`
	UpdatedAt   time.Time     `gorm:"column:updated_at;not null"`
}

func (Product) TableName() string {
	return "products"
}
