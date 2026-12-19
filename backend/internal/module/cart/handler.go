package cart

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
)

// Handler 处理 C 端购物车查询与变更请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// GetCart 获取当前用户购物车明细与实时汇总
// @Summary 获取购物车
// @Tags Cart
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart [get]
func (h *Handler) GetCart(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	snapshot, err := h.svc.GetCart(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}

// AddItem 加购商品（数量累加）
// @Summary 加购商品
// @Tags Cart
// @Security BearerAuth
// @Param body body AddItemRequest true "加购商品与数量"
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart/items [post]
func (h *Handler) AddItem(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req AddItemRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	productID, err := idparse.Parse(req.ProductID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	snapshot, err := h.svc.AddItem(c.Request.Context(), principal.UserID, productID, *req.Quantity)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}

// UpdateQuantity 修改购物车单品数量
// @Summary 修改购物车商品数量
// @Tags Cart
// @Security BearerAuth
// @Param product_id path string true "商品 ID"
// @Param body body UpdateQuantityRequest true "目标数量"
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart/items/{product_id} [put]
func (h *Handler) UpdateQuantity(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	productID, err := idparse.Parse(c.Param("product_id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req UpdateQuantityRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	snapshot, err := h.svc.UpdateQuantity(c.Request.Context(), principal.UserID, productID, *req.Quantity)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}

// UpdateSelected 批量勾选或取消勾选购物车商品
// @Summary 批量设置购物车勾选状态
// @Tags Cart
// @Security BearerAuth
// @Param body body UpdateSelectedRequest true "勾选目标与状态"
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart/items/selected [patch]
func (h *Handler) UpdateSelected(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req UpdateSelectedRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	snapshot, err := h.svc.UpdateSelected(c.Request.Context(), principal.UserID, req.ProductIDs, req.All, *req.Selected)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}

// RemoveItems 批量移除购物车商品
// @Summary 移除购物车商品
// @Tags Cart
// @Security BearerAuth
// @Param body body RemoveItemsRequest true "待移除商品 ID 列表"
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart/items/remove [post]
func (h *Handler) RemoveItems(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req RemoveItemsRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	snapshot, err := h.svc.RemoveItems(c.Request.Context(), principal.UserID, req.ProductIDs)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}

// Clear 清空当前用户购物车
// @Summary 清空购物车
// @Tags Cart
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=CartVO}
// @Router /cart [delete]
func (h *Handler) Clear(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	snapshot, err := h.svc.Clear(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, CartVOOf(snapshot))
}
