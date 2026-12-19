package order

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// ListAll 分页查询全平台订单
// @Summary 分页查询全平台订单
// @Tags Order
// @Security BearerAuth
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param account_id query string false "C 端账号 ID"
// @Param status query string false "订单状态"
// @Param fulfillment_type query string false "履约方式(DELIVERY/PICKUP)"
// @Param order_no query string false "订单号"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[OrderVO]}
// @Router /admin/orders [get]
func (h *Handler) ListAll(c *gin.Context) {
	var query ListQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	var accountID *int64
	if strx.HasText(query.AccountID) {
		parsed, err := idparse.Parse(query.AccountID)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}
		accountID = &parsed
	}

	res, err := h.svc.List(c.Request.Context(), ListInput{
		AccountID:       accountID,
		Status:          query.Status,
		FulfillmentType: query.FulfillmentType,
		OrderNo:         query.OrderNo,
		Page:            query.Query,
	}, false)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, pagination.NewResult(OrderVOsOf(res.Items), res.Total, query.Query))
}

// GetAny 查询任意订单详情
// @Summary 查询订单详情
// @Tags Order
// @Security BearerAuth
// @Param order_no path string true "订单号"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /admin/orders/{order_no} [get]
func (h *Handler) GetAny(c *gin.Context) {
	detail, err := h.svc.GetByOrderNo(c.Request.Context(), nil, c.Param("order_no"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// BatchComplete 批量完成已支付订单
// @Summary 批量完成订单
// @Tags Order
// @Security BearerAuth
// @Param body body BatchCompleteRequest true "订单号列表"
// @Success 200 {object} apiresponse.ApiResponse{data=BatchCompleteVO}
// @Router /admin/orders/complete [post]
func (h *Handler) BatchComplete(c *gin.Context) {
	var req BatchCompleteRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	completed, err := h.svc.BatchComplete(c.Request.Context(), req.OrderNos)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, BatchCompleteVO{CompletedCount: completed})
}

// CancelAny 商家取消订单并处理全额退款
// @Summary 取消订单并退款
// @Tags Order
// @Security BearerAuth
// @Param order_no path string true "订单号"
// @Param body body CancelRequest true "取消原因"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /admin/orders/{order_no}/cancel [post]
func (h *Handler) CancelAny(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req CancelRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	detail, err := h.svc.Cancel(c.Request.Context(), CancelInput{
		OperatorID: principal.UserID,
		OrderNo:    c.Param("order_no"),
		Actor:      CancelActorMerchant,
		Reason:     req.Reason,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}
