package catalog

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

const multipartBodyOverhead = 1 << 20 // 为 multipart 表单头预留 1MB 余量

// ProductHandler 处理商品浏览与维护请求。
type ProductHandler struct {
	svc *ProductService
}

func NewProductHandler(svc *ProductService) *ProductHandler {
	return &ProductHandler{svc: svc}
}

// List 分页查询商品列表（onlyVisible=true 供 C 端，false 供 B 端）
// @Summary 分页查询商品列表
// @Tags Catalog
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param category_id query string false "分类 ID"
// @Param keyword query string false "名称或简介关键字"
// @Param sort query string false "排序(newest/price_asc/price_desc/sales_desc)"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[ProductVO]}
// @Router /products [get]
func (h *ProductHandler) List(onlyVisible bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		var query ListProductsQuery
		if err := apiresponse.BindQuery(c, &query); err != nil {
			apiresponse.Error(c, err)
			return
		}

		var categoryID *int64
		if strx.HasText(query.CategoryID) {
			parsed, err := idparse.Parse(query.CategoryID)
			if err != nil {
				apiresponse.Error(c, err)
				return
			}
			categoryID = &parsed
		}

		res, err := h.svc.List(c.Request.Context(), ListProductsInput{
			CategoryID:  categoryID,
			Keyword:     query.Keyword,
			Status:      query.Status,
			MaxStock:    query.MaxStock,
			Sort:        query.Sort,
			OnlyVisible: onlyVisible,
			Page:        query.Query,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, pagination.NewResult(ProductVOsOf(res.Items), res.Total, query.Query))
	}
}

// Detail 查看单个商品详情
// @Summary 查询商品详情
// @Tags Catalog
// @Param id path string true "商品 ID"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /products/{id} [get]
func (h *ProductHandler) Detail(onlyVisible bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := idparse.Parse(c.Param("id"))
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		p, err := h.svc.GetByID(c.Request.Context(), id, onlyVisible)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, ProductVOOf(p))
	}
}

// ListAll 分页查询全量商品列表（含下架商品与禁用分类下的商品）
// @Summary 分页查询全量商品列表
// @Tags Catalog
// @Security BearerAuth
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param category_id query string false "分类 ID"
// @Param keyword query string false "名称或简介关键字"
// @Param status query string false "上架状态(ON_SALE/OFF_SALE)"
// @Param max_stock query int false "最大库存阈值(>=0)"
// @Param sort query string false "排序(newest/price_asc/price_desc/sales_desc)"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[ProductVO]}
// @Router /admin/products [get]
func (h *ProductHandler) ListAll(c *gin.Context) {
	h.List(false)(c)
}

// DetailAny 查询任意商品详情（含下架商品）
// @Summary 查询全量商品详情
// @Tags Catalog
// @Security BearerAuth
// @Param id path string true "商品 ID"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /admin/products/{id} [get]
func (h *ProductHandler) DetailAny(c *gin.Context) {
	h.Detail(false)(c)
}

// Create 新增商品
// @Summary 新增商品
// @Tags Catalog
// @Security BearerAuth
// @Param body body CreateProductRequest true "商品信息"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /admin/products [post]
func (h *ProductHandler) Create(c *gin.Context) {
	var req CreateProductRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	categoryID, err := idparse.Parse(req.CategoryID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	p, err := h.svc.Create(c.Request.Context(), CreateProductInput{
		CategoryID:  categoryID,
		Name:        req.Name,
		Description: req.Description,
		PriceCents:  *req.PriceCents,
		Stock:       req.Stock,
		Status:      req.Status,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ProductVOOf(p))
}

// Update 编辑商品基础信息与价格（不覆盖库存与封面路径）
// @Summary 编辑商品信息
// @Tags Catalog
// @Security BearerAuth
// @Param id path string true "商品 ID"
// @Param body body UpdateProductRequest true "商品信息"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /admin/products/{id} [put]
func (h *ProductHandler) Update(c *gin.Context) {
	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req UpdateProductRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	categoryID, err := idparse.Parse(req.CategoryID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	p, err := h.svc.Update(c.Request.Context(), UpdateProductInput{
		ID:          id,
		CategoryID:  categoryID,
		Name:        req.Name,
		Description: req.Description,
		PriceCents:  *req.PriceCents,
		Status:      req.Status,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ProductVOOf(p))
}

// UpdateCover 上传并更换商品封面主图
// @Summary 上传商品封面图
// @Tags Catalog
// @Security BearerAuth
// @Accept multipart/form-data
// @Param id path string true "商品 ID"
// @Param file formData file true "封面图片"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /admin/products/{id}/cover [post]
func (h *ProductHandler) UpdateCover(c *gin.Context) {
	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.svc.CoverMaxSize()+multipartBodyOverhead)
	fh, err := c.FormFile("file")
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			apiresponse.Error(c, bizerr.NewWithMessage(apicode.BAD_REQUEST, "文件大小超出限制"))
			return
		}
		apiresponse.Error(c, bizerr.NewWithMessage(apicode.BAD_REQUEST, "请上传商品封面文件"))
		return
	}

	p, err := h.svc.UpdateCover(c.Request.Context(), id, fh)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ProductVOOf(p))
}

// BatchUpdateStatus 批量上架或下架商品
// @Summary 批量更新商品上架状态
// @Tags Catalog
// @Security BearerAuth
// @Param body body BatchUpdateProductStatusRequest true "批量状态更新参数"
// @Success 200 {object} apiresponse.ApiResponse{data=BatchUpdateProductStatusVO}
// @Router /admin/products/status [patch]
func (h *ProductHandler) BatchUpdateStatus(c *gin.Context) {
	var req BatchUpdateProductStatusRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	updated, err := h.svc.BatchUpdateStatus(c.Request.Context(), req.IDs, req.Status)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, BatchUpdateProductStatusVO{UpdatedCount: updated})
}

// AdjustStock 按增量原子增减商品库存
// @Summary 调整商品库存
// @Tags Catalog
// @Security BearerAuth
// @Param id path string true "商品 ID"
// @Param body body AdjustStockRequest true "库存增量(正数补货, 负数扣减)"
// @Success 200 {object} apiresponse.ApiResponse{data=ProductVO}
// @Router /admin/products/{id}/stock [patch]
func (h *ProductHandler) AdjustStock(c *gin.Context) {
	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req AdjustStockRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	p, err := h.svc.AdjustStock(c.Request.Context(), id, *req.Delta)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ProductVOOf(p))
}
