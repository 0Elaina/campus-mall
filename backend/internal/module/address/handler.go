package address

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
)

// Handler 处理 C 端校园收货地址簿管理请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// List 查询当前用户的收货地址列表
// @Summary 查询收货地址列表
// @Tags Address
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=[]VO}
// @Router /addresses [get]
func (h *Handler) List(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	items, err := h.svc.List(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOsOf(items))
}

// Create 新增收货地址
// @Summary 新增收货地址
// @Tags Address
// @Security BearerAuth
// @Param body body SaveRequest true "收货地址信息"
// @Success 200 {object} apiresponse.ApiResponse{data=VO}
// @Router /addresses [post]
func (h *Handler) Create(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req SaveRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	addr, err := h.svc.Create(c.Request.Context(), principal.UserID, SaveInput{
		RecipientName: req.RecipientName,
		Phone:         req.Phone,
		Building:      req.Building,
		Room:          req.Room,
		IsDefault:     req.IsDefault,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOOf(addr))
}

// Update 编辑指定收货地址
// @Summary 编辑收货地址
// @Tags Address
// @Security BearerAuth
// @Param id path string true "地址 ID"
// @Param body body SaveRequest true "收货地址信息"
// @Success 200 {object} apiresponse.ApiResponse{data=VO}
// @Router /addresses/{id} [put]
func (h *Handler) Update(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req SaveRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	addr, err := h.svc.Update(c.Request.Context(), principal.UserID, id, SaveInput{
		RecipientName: req.RecipientName,
		Phone:         req.Phone,
		Building:      req.Building,
		Room:          req.Room,
		IsDefault:     req.IsDefault,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOOf(addr))
}

// SetDefault 将指定收货地址设为默认地址
// @Summary 设为默认收货地址
// @Tags Address
// @Security BearerAuth
// @Param id path string true "地址 ID"
// @Success 200 {object} apiresponse.ApiResponse{data=VO}
// @Router /addresses/{id}/default [patch]
func (h *Handler) SetDefault(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	addr, err := h.svc.SetDefault(c.Request.Context(), principal.UserID, id)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOOf(addr))
}

// Delete 删除指定收货地址
// @Summary 删除收货地址
// @Tags Address
// @Security BearerAuth
// @Param id path string true "地址 ID"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /addresses/{id} [delete]
func (h *Handler) Delete(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	id, err := idparse.Parse(c.Param("id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	if err := h.svc.Delete(c.Request.Context(), principal.UserID, id); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}
