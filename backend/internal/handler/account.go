package handler

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/service"
)

// AccountHandler 处理个人资料自助维护与账号管控请求。
type AccountHandler struct {
	accountSvc *service.AccountService
}

func NewAccountHandler(accountSvc *service.AccountService) *AccountHandler {
	return &AccountHandler{accountSvc: accountSvc}
}

// UpdateProfile 修改当前登录账号昵称
// @Summary 修改个人昵称
// @Tags Account
// @Param body body UpdateProfileRequest true "资料信息"
// @Success 200 {object} apiresponse.ApiResponse{data=AccountVO}
// @Router /account/profile [patch]
func (h *AccountHandler) UpdateProfile(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req UpdateProfileRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	account, err := h.accountSvc.UpdateProfile(c.Request.Context(), principal.UserID, req.Nickname)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, AccountVOOf(account))
}

// UpdateAvatar 上传并更换当前登录账号头像
// @Summary 上传个人头像
// @Tags Account
// @Param file formData file true "头像图片"
// @Success 200 {object} apiresponse.ApiResponse{data=AccountVO}
// @Router /account/avatar [post]
func (h *AccountHandler) UpdateAvatar(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	fh, err := c.FormFile("file")
	if err != nil {
		apiresponse.Error(c, bizerr.NewWithMessage(apicode.BAD_REQUEST, "请上传头像文件"))
		return
	}

	account, err := h.accountSvc.UpdateAvatar(c.Request.Context(), principal.UserID, fh)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, AccountVOOf(account))
}

// ChangePassword 修改当前登录账号密码并吊销全部会话
// @Summary 修改登录密码
// @Tags Account
// @Param body body ChangePasswordRequest true "密码信息"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /account/password [put]
func (h *AccountHandler) ChangePassword(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	var req ChangePasswordRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	if err := h.accountSvc.ChangePassword(c.Request.Context(), principal.UserID, req.OldPassword, req.NewPassword); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}

// ListAccounts 分页筛选指定端类型账号列表
// @Summary 分页查询账号列表
// @Tags Account
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param keyword query string false "用户名或昵称关键字"
// @Param status query string false "账号状态(ACTIVE/DISABLED)"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[AccountVO]}
// @Router /admin/accounts [get]
func (h *AccountHandler) ListAccounts(accountType auth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var query ListAccountsQuery
		if err := apiresponse.BindQuery(c, &query); err != nil {
			apiresponse.Error(c, err)
			return
		}

		res, err := h.accountSvc.ListAccounts(c.Request.Context(), service.ListAccountsInput{
			AccountType: accountType,
			Keyword:     query.Keyword,
			Status:      query.Status,
			Page:        query.Query,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, pagination.NewResult(AccountVOsOf(res.Items), res.Total, query.Query))
	}
}

// BatchUpdateStatus 批量启用或禁用指定端类型账号
// @Summary 批量更新账号状态
// @Tags Account
// @Param body body BatchUpdateStatusRequest true "批量状态更新参数"
// @Success 200 {object} apiresponse.ApiResponse{data=BatchUpdateStatusVO}
// @Router /admin/accounts/status [patch]
func (h *AccountHandler) BatchUpdateStatus(accountType auth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req BatchUpdateStatusRequest
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}

		updated, err := h.accountSvc.BatchUpdateStatus(c.Request.Context(), service.BatchUpdateStatusInput{
			AccountType: accountType,
			IDs:         req.IDs,
			Status:      req.Status,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, BatchUpdateStatusVO{UpdatedCount: updated})
	}
}

// ResetPassword 重置指定端类型账号密码并吊销其全部会话
// @Summary 重置账号密码
// @Tags Account
// @Param id path string true "账号 ID"
// @Param body body ResetPasswordRequest true "新密码"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /admin/accounts/{id}/password [put]
func (h *AccountHandler) ResetPassword(accountType auth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		accountID, err := idparse.Parse(c.Param("id"))
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		var req ResetPasswordRequest
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}

		err = h.accountSvc.ResetPassword(c.Request.Context(), service.ResetPasswordInput{
			AccountType: accountType,
			AccountID:   accountID,
			NewPassword: req.NewPassword,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, nil)
	}
}
