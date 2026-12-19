package wallet

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
)

// Handler 处理 C 端钱包自助操作与平台钱包审计/调账请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// GetMyWallet 查询当前登录 C 端用户的钱包余额
// @Summary 查询我的钱包
// @Tags Wallet
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=WalletVO}
// @Router /wallet [get]
func (h *Handler) GetMyWallet(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	w, err := h.svc.GetMyWallet(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, WalletVOOf(w))
}

// Recharge 执行 C 端 1:1 模拟充值
// @Summary 模拟充值代币
// @Tags Wallet
// @Security BearerAuth
// @Param Idempotency-Key header string true "幂等键"
// @Param body body RechargeRequest true "充值金额(分)与备注"
// @Success 200 {object} apiresponse.ApiResponse{data=MutationVO}
// @Router /wallet/recharges [post]
func (h *Handler) Recharge(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req RechargeRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	res, err := h.svc.Recharge(c.Request.Context(), RechargeInput{
		AccountID:      principal.UserID,
		AmountCents:    *req.AmountCents,
		IdempotencyKey: c.GetHeader(middleware.HeaderIdempotencyKey),
		Remark:         req.Remark,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, MutationVOOf(res))
}

// ListMyTransactions 分页查询当前登录用户的账务流水
// @Summary 查询我的钱包流水
// @Tags Wallet
// @Security BearerAuth
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param biz_type query string false "业务类型(RECHARGE/ORDER_PAY/ORDER_REFUND/MANUAL_ADJUST)"
// @Param direction query string false "方向(IN/OUT)"
// @Param tx_no query string false "流水号"
// @Param biz_no query string false "关联业务单号"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[TransactionVO]}
// @Router /wallet/transactions [get]
func (h *Handler) ListMyTransactions(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var query ListTransactionsQuery
	if err := apiresponse.BindQuery(c, &query); err != nil {
		apiresponse.Error(c, err)
		return
	}

	accountID := principal.UserID
	res, err := h.svc.ListTransactions(c.Request.Context(), ListTransactionsInput{
		AccountID: &accountID,
		BizType:   query.BizType,
		Direction: query.Direction,
		TxNo:      query.TxNo,
		BizNo:     query.BizNo,
		Page:      query.Query,
	}, true)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, pagination.NewResult(TransactionVOsOf(res.Items), res.Total, query.Query))
}

// GetAccountWallet 查询指定 C 端账号的钱包余额
// @Summary 查询指定用户钱包
// @Tags Wallet
// @Security BearerAuth
// @Param account_id path string true "C 端账号 ID"
// @Success 200 {object} apiresponse.ApiResponse{data=WalletVO}
// @Router /admin/wallets/{account_id} [get]
func (h *Handler) GetAccountWallet(c *gin.Context) {
	accountID, err := idparse.Parse(c.Param("account_id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	w, err := h.svc.GetWalletByAccount(c.Request.Context(), accountID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, WalletVOOf(w))
}

// Adjust 对指定 C 端用户钱包执行人工调账
// @Summary 人工调整用户钱包余额
// @Tags Wallet
// @Security BearerAuth
// @Param Idempotency-Key header string true "幂等键"
// @Param account_id path string true "C 端账号 ID"
// @Param body body AdjustRequest true "调账增量与原因"
// @Success 200 {object} apiresponse.ApiResponse{data=MutationVO}
// @Router /admin/wallets/{account_id}/adjust [post]
func (h *Handler) Adjust(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	accountID, err := idparse.Parse(c.Param("account_id"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req AdjustRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	res, err := h.svc.Adjust(c.Request.Context(), AdjustInput{
		AccountID:      accountID,
		OperatorID:     principal.UserID,
		DeltaCents:     *req.DeltaCents,
		IdempotencyKey: c.GetHeader(middleware.HeaderIdempotencyKey),
		Remark:         req.Remark,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, MutationVOOf(res))
}

// ListAllTransactions 分页审计全平台钱包流水
// @Summary 分页查询全平台账务流水
// @Tags Wallet
// @Security BearerAuth
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param account_id query string false "C 端账号 ID"
// @Param biz_type query string false "业务类型(RECHARGE/ORDER_PAY/ORDER_REFUND/MANUAL_ADJUST)"
// @Param direction query string false "方向(IN/OUT)"
// @Param tx_no query string false "流水号"
// @Param biz_no query string false "关联业务单号"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[TransactionVO]}
// @Router /admin/wallet-transactions [get]
func (h *Handler) ListAllTransactions(c *gin.Context) {
	var query ListTransactionsQuery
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

	res, err := h.svc.ListTransactions(c.Request.Context(), ListTransactionsInput{
		AccountID: accountID,
		BizType:   query.BizType,
		Direction: query.Direction,
		TxNo:      query.TxNo,
		BizNo:     query.BizNo,
		Page:      query.Query,
	}, false)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, pagination.NewResult(TransactionVOsOf(res.Items), res.Total, query.Query))
}
