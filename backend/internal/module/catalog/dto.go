package catalog

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type CreateCategoryRequest struct {
	Name      string `json:"name" binding:"required"`
	SortOrder int    `json:"sort_order"`
	Status    string `json:"status"`
}

type UpdateCategoryRequest struct {
	Name      string `json:"name" binding:"required"`
	SortOrder int    `json:"sort_order"`
	Status    string `json:"status"`
}

type CategoryVO struct {
	ID        string         `json:"id"`
	Name      string         `json:"name"`
	SortOrder int            `json:"sort_order"`
	Status    CategoryStatus `json:"status"`
	CreatedAt string         `json:"created_at"`
	UpdatedAt string         `json:"updated_at"`
}

func CategoryVOOf(c *Category) CategoryVO {
	return CategoryVO{
		ID:        strconv.FormatInt(c.ID, 10),
		Name:      c.Name,
		SortOrder: c.SortOrder,
		Status:    c.Status,
		CreatedAt: timex.FormatRFC3339(c.CreatedAt),
		UpdatedAt: timex.FormatRFC3339(c.UpdatedAt),
	}
}

func CategoryVOsOf(items []Category) []CategoryVO {
	vos := make([]CategoryVO, 0, len(items))
	for i := range items {
		vos = append(vos, CategoryVOOf(&items[i]))
	}
	return vos
}

type ListProductsQuery struct {
	pagination.Query
	CategoryID string `form:"category_id"`
	Keyword    string `form:"keyword"`
	Status     string `form:"status"`
	MaxStock   *int   `form:"max_stock"`
	Sort       string `form:"sort"`
}

type CreateProductRequest struct {
	CategoryID  string `json:"category_id" binding:"required"`
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	PriceCents  *int64 `json:"price_cents" binding:"required"`
	Stock       int    `json:"stock"`
	Status      string `json:"status"`
}

type UpdateProductRequest struct {
	CategoryID  string `json:"category_id" binding:"required"`
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	PriceCents  *int64 `json:"price_cents" binding:"required"`
	Status      string `json:"status"`
}

type BatchUpdateProductStatusRequest struct {
	IDs    []string `json:"ids" binding:"required"`
	Status string   `json:"status" binding:"required"`
}

type BatchUpdateProductStatusVO struct {
	UpdatedCount int64 `json:"updated_count"`
}

type AdjustStockRequest struct {
	Delta *int `json:"delta" binding:"required"`
}

type ProductVO struct {
	ID          string        `json:"id"`
	CategoryID  string        `json:"category_id"`
	Name        string        `json:"name"`
	Description string        `json:"description"`
	CoverPath   string        `json:"cover_path"`
	PriceCents  int64         `json:"price_cents"`
	Stock       int           `json:"stock"`
	SalesCount  int           `json:"sales_count"`
	Status      ProductStatus `json:"status"`
	CreatedAt   string        `json:"created_at"`
	UpdatedAt   string        `json:"updated_at"`
}

func ProductVOOf(p *Product) ProductVO {
	return ProductVO{
		ID:          strconv.FormatInt(p.ID, 10),
		CategoryID:  strconv.FormatInt(p.CategoryID, 10),
		Name:        p.Name,
		Description: p.Description,
		CoverPath:   p.CoverPath,
		PriceCents:  p.PriceCents,
		Stock:       p.Stock,
		SalesCount:  p.SalesCount,
		Status:      p.Status,
		CreatedAt:   timex.FormatRFC3339(p.CreatedAt),
		UpdatedAt:   timex.FormatRFC3339(p.UpdatedAt),
	}
}

func ProductVOsOf(items []Product) []ProductVO {
	vos := make([]ProductVO, 0, len(items))
	for i := range items {
		vos = append(vos, ProductVOOf(&items[i]))
	}
	return vos
}
