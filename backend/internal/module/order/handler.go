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

// Handler 处理 C 端交易与 B 端订单管控请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// Create 创建待支付订单
// @Summary 创建订单
// @Tags Order
// @Param Idempotency-Key header string true "幂等键"
// @Param body body CreateRequest true "下单信息"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /orders [post]
func (h *Handler) Create(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req CreateRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	var addressID *int64
	if strx.HasText(req.AddressID) {
		parsed, err := idparse.Parse(req.AddressID)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}
		addressID = &parsed
	}

	directItems := make([]DirectItemInput, 0, len(req.Items))
	for _, it := range req.Items {
		pid, err := idparse.Parse(it.ProductID)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}
		directItems = append(directItems, DirectItemInput{
			ProductID: pid,
			Quantity:  *it.Quantity,
		})
	}

	detail, err := h.svc.Create(c.Request.Context(), CreateInput{
		AccountID:       principal.UserID,
		Source:          req.Source,
		FulfillmentType: req.FulfillmentType,
		AddressID:       addressID,
		RecipientName:   req.RecipientName,
		RecipientPhone:  req.RecipientPhone,
		Remark:          req.Remark,
		Items:           directItems,
		IdempotencyKey:  c.GetHeader(middleware.HeaderIdempotencyKey),
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// ListMy 分页查询当前用户订单
// @Summary 查询我的订单列表
// @Tags Order
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param status query string false "订单状态"
// @Param fulfillment_type query string false "履约方式(DELIVERY/PICKUP)"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[OrderVO]}
// @Router /orders [get]
func (h *Handler) ListMy(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var query ListQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	accountID := principal.UserID
	res, err := h.svc.List(c.Request.Context(), ListInput{
		AccountID:       &accountID,
		Status:          query.Status,
		FulfillmentType: query.FulfillmentType,
		OrderNo:         query.OrderNo,
		Page:            query.Query,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, pagination.NewResult(OrderVOsOf(res.Items), res.Total, query.Query))
}

// GetMy 查询当前用户单笔订单详情
// @Summary 查询我的订单详情
// @Tags Order
// @Param order_no path string true "订单号"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /orders/{order_no} [get]
func (h *Handler) GetMy(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	accountID := principal.UserID
	detail, err := h.svc.GetByOrderNo(c.Request.Context(), &accountID, c.Param("order_no"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// Pay 使用模拟代币支付订单
// @Summary 代币支付订单
// @Tags Order
// @Param Idempotency-Key header string true "幂等键"
// @Param order_no path string true "订单号"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /orders/{order_no}/pay [post]
func (h *Handler) Pay(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	detail, err := h.svc.Pay(
		c.Request.Context(),
		principal.UserID,
		c.Param("order_no"),
		c.GetHeader(middleware.HeaderIdempotencyKey),
	)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// CancelMy 买家取消订单（未付回补库存，已付全额退款）
// @Summary 取消我的订单
// @Tags Order
// @Param order_no path string true "订单号"
// @Param body body CancelRequest false "取消原因"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /orders/{order_no}/cancel [post]
func (h *Handler) CancelMy(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req CancelRequest
	if c.Request.ContentLength > 0 {
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}
	}

	accountID := principal.UserID
	detail, err := h.svc.Cancel(c.Request.Context(), CancelInput{
		AccountID:  &accountID,
		OperatorID: principal.UserID,
		OrderNo:    c.Param("order_no"),
		Actor:      CancelActorBuyer,
		Reason:     req.Reason,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// Confirm 买家自助确认收货或确认已自提
// @Summary 确认完成订单
// @Tags Order
// @Param order_no path string true "订单号"
// @Success 200 {object} apiresponse.ApiResponse{data=OrderVO}
// @Router /orders/{order_no}/confirm [post]
func (h *Handler) Confirm(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	detail, err := h.svc.Confirm(c.Request.Context(), principal.UserID, c.Param("order_no"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, OrderVOOf(detail))
}

// ListAll 分页查询全平台订单
// @Summary 分页查询全平台订单
// @Tags Order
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
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, pagination.NewResult(OrderVOsOf(res.Items), res.Total, query.Query))
}

// GetAny 查询任意订单详情
// @Summary 查询订单详情
// @Tags Order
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
