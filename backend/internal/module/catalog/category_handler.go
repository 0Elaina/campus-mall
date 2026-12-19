package catalog

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
)

// CategoryHandler 处理商品分类查询与维护请求。
type CategoryHandler struct {
	svc *CategoryService
}

func NewCategoryHandler(svc *CategoryService) *CategoryHandler {
	return &CategoryHandler{svc: svc}
}

// List 查询商品分类列表（onlyActive=true 供 C 端，false 供 B 端）
// @Summary 查询商品分类列表
// @Tags Catalog
// @Success 200 {object} apiresponse.ApiResponse{data=[]CategoryVO}
// @Router /categories [get]
func (h *CategoryHandler) List(onlyActive bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		items, err := h.svc.List(c.Request.Context(), onlyActive)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}
		apiresponse.Success(c, CategoryVOsOf(items))
	}
}

// ListAll 查询全量商品分类列表（含已禁用分类）
// @Summary 查询全量商品分类列表
// @Tags Catalog
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=[]CategoryVO}
// @Router /admin/categories [get]
func (h *CategoryHandler) ListAll(c *gin.Context) {
	h.List(false)(c)
}

// Create 新增商品分类
// @Summary 新增商品分类
// @Tags Catalog
// @Security BearerAuth
// @Param body body CreateCategoryRequest true "分类信息"
// @Success 200 {object} apiresponse.ApiResponse{data=CategoryVO}
// @Router /admin/categories [post]
func (h *CategoryHandler) Create(c *gin.Context) {
	var req CreateCategoryRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	cat, err := h.svc.Create(c.Request.Context(), CreateCategoryInput{
		Name:      req.Name,
		SortOrder: req.SortOrder,
		Status:    req.Status,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CategoryVOOf(cat))
}

// Update 编辑商品分类
// @Summary 编辑商品分类
// @Tags Catalog
// @Security BearerAuth
// @Param id path string true "分类 ID"
// @Param body body UpdateCategoryRequest true "分类信息"
// @Success 200 {object} apiresponse.ApiResponse{data=CategoryVO}
// @Router /admin/categories/{id} [put]
func (h *CategoryHandler) Update(c *gin.Context) {
	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req UpdateCategoryRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	cat, err := h.svc.Update(c.Request.Context(), UpdateCategoryInput{
		ID:        id,
		Name:      req.Name,
		SortOrder: req.SortOrder,
		Status:    req.Status,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CategoryVOOf(cat))
}

// Delete 删除无关联商品的分类
// @Summary 删除商品分类
// @Tags Catalog
// @Security BearerAuth
// @Param id path string true "分类 ID"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /admin/categories/{id} [delete]
func (h *CategoryHandler) Delete(c *gin.Context) {
	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	if err := h.svc.Delete(c.Request.Context(), id); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}
