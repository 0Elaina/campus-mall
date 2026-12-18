package pagination

import "gorm.io/gorm"

const (
	DefaultPage     = 1
	DefaultPageSize = 20
	MaxPageSize     = 100
)

// Query 通用分页查询参数，可直接用于 Gin ShouldBindQuery。
type Query struct {
	Page     int `form:"page"`
	PageSize int `form:"page_size"`
}

// Normalize 规范化页码与页大小，防止非法值或超大分页请求。
func (q *Query) Normalize() {
	if q.Page < 1 {
		q.Page = DefaultPage
	}
	if q.PageSize < 1 {
		q.PageSize = DefaultPageSize
	} else if q.PageSize > MaxPageSize {
		q.PageSize = MaxPageSize
	}
}

// Offset 计算 SQL OFFSET 偏移量。
func (q Query) Offset() int {
	q.Normalize()
	return (q.Page - 1) * q.PageSize
}

// Result 通用泛型分页响应体。
type Result[T any] struct {
	Items    []T   `json:"items"`
	Total    int64 `json:"total"`
	Page     int   `json:"page"`
	PageSize int   `json:"page_size"`
}

// NewResult 构造分页结果，并确保空列表序列化为 [] 而非 null。
func NewResult[T any](items []T, total int64, q Query) Result[T] {
	q.Normalize()
	if items == nil {
		items = []T{}
	}
	return Result[T]{
		Items:    items,
		Total:    total,
		Page:     q.Page,
		PageSize: q.PageSize,
	}
}

// Scope 返回可直接传入 db.Scopes(...) 的 GORM 分页作用域。
func Scope(q Query) func(*gorm.DB) *gorm.DB {
	q.Normalize()
	return func(db *gorm.DB) *gorm.DB {
		return db.Offset((q.Page - 1) * q.PageSize).Limit(q.PageSize)
	}
}
