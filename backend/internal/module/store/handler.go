package store

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
)

// Handler 处理店铺公开查询与 B 端信息维护请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// Get 查询店铺信息与置顶公告
// @Summary 查询店铺信息与公告
// @Tags Store
// @Success 200 {object} apiresponse.ApiResponse{data=StoreVO}
// @Router /store [get]
func (h *Handler) Get(c *gin.Context) {
	settings, err := h.svc.Get(c.Request.Context())
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, StoreVOOf(settings))
}

// GetManaged 管理端查询店铺信息与置顶公告
// @Summary 查询店铺信息与公告（管理端）
// @Tags Store
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=StoreVO}
// @Router /admin/store [get]
func (h *Handler) GetManaged(c *gin.Context) {
	h.Get(c)
}

// Update 全量更新店铺信息、营业状态与置顶公告
// @Summary 更新店铺信息与公告
// @Tags Store
// @Security BearerAuth
// @Param body body UpdateRequest true "店铺设置"
// @Success 200 {object} apiresponse.ApiResponse{data=StoreVO}
// @Router /admin/store [put]
func (h *Handler) Update(c *gin.Context) {
	var req UpdateRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	settings, err := h.svc.Update(c.Request.Context(), UpdateInput{
		Name:          req.Name,
		Status:        req.Status,
		BusinessHours: req.BusinessHours,
		PickupAddress: req.PickupAddress,
		ContactPhone:  req.ContactPhone,
		Notice:        req.Notice,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, StoreVOOf(settings))
}
