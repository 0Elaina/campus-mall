package account

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
)

const multipartBodyOverhead = 1 << 20 // 为 multipart 表单头预留 1MB 余量

// Handler 处理个人资料自助维护与账号管控请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// UpdateProfile 修改当前登录账号昵称
// @Summary 修改个人昵称
// @Tags Account
// @Security BearerAuth
// @Param body body UpdateProfileRequest true "资料信息"
// @Success 200 {object} apiresponse.ApiResponse{data=VO}
// @Router /account/profile [patch]
func (h *Handler) UpdateProfile(c *gin.Context) {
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

	account, err := h.svc.UpdateProfile(c.Request.Context(), principal.UserID, req.Nickname)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	methods, err := h.svc.AuthMethods(c.Request.Context(), account)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOOf(account, methods))
}

// UpdateAvatar 上传并更换当前登录账号头像
// @Summary 上传个人头像
// @Tags Account
// @Security BearerAuth
// @Accept multipart/form-data
// @Param file formData file true "头像图片"
// @Success 200 {object} apiresponse.ApiResponse{data=VO}
// @Router /account/avatar [post]
func (h *Handler) UpdateAvatar(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, h.svc.AvatarMaxSize()+multipartBodyOverhead)
	fh, err := c.FormFile("file")
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			apiresponse.Error(c, bizerr.NewWithMessage(apicode.BAD_REQUEST, "文件大小超出限制"))
			return
		}
		apiresponse.Error(c, bizerr.NewWithMessage(apicode.BAD_REQUEST, "请上传头像文件"))
		return
	}

	account, err := h.svc.UpdateAvatar(c.Request.Context(), principal.UserID, fh)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	methods, err := h.svc.AuthMethods(c.Request.Context(), account)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, VOOf(account, methods))
}

// ChangePassword 修改当前登录账号密码并吊销全部会话
// @Summary 修改登录密码
// @Tags Account
// @Security BearerAuth
// @Param body body ChangePasswordRequest true "密码信息"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /account/password [put]
func (h *Handler) ChangePassword(c *gin.Context) {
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

	if err := h.svc.ChangePassword(c.Request.Context(), principal.UserID, req.OldPassword, req.NewPassword); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}

// List 分页筛选指定端类型账号列表
// @Summary 分页查询账号列表
// @Tags Account
// @Security BearerAuth
// @Param page query int false "页码"
// @Param page_size query int false "每页数量"
// @Param keyword query string false "用户名或昵称关键字"
// @Param status query string false "账号状态(ACTIVE/DISABLED)"
// @Success 200 {object} apiresponse.ApiResponse{data=pagination.Result[VO]}
// @Router /admin/accounts [get]
func (h *Handler) List(accountType pkgauth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var query ListQuery
		if err := apiresponse.BindQuery(c, &query); err != nil {
			apiresponse.Error(c, err)
			return
		}

		res, err := h.svc.List(c.Request.Context(), ListInput{
			AccountType: accountType,
			Keyword:     query.Keyword,
			Status:      query.Status,
			Page:        query.Query,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		methods, err := h.svc.AuthMethodsForAccounts(c.Request.Context(), res.Items)
		if err != nil {
			apiresponse.Error(c, err)
			return
		}
		apiresponse.Success(c, pagination.NewResult(VOsOf(res.Items, methods), res.Total, query.Query))
	}
}

// BatchUpdateStatus 批量启用或禁用指定端类型账号
// @Summary 批量更新账号状态
// @Tags Account
// @Security BearerAuth
// @Param body body BatchUpdateStatusRequest true "批量状态更新参数"
// @Success 200 {object} apiresponse.ApiResponse{data=BatchUpdateStatusVO}
// @Router /admin/accounts/status [patch]
func (h *Handler) BatchUpdateStatus(accountType pkgauth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req BatchUpdateStatusRequest
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}

		updated, err := h.svc.BatchUpdateStatus(c.Request.Context(), BatchUpdateStatusInput{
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
// @Security BearerAuth
// @Param id path string true "账号 ID"
// @Param body body ResetPasswordRequest true "新密码"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /admin/accounts/{id}/password [put]
func (h *Handler) ResetPassword(accountType pkgauth.AccountType) gin.HandlerFunc {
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

		err = h.svc.ResetPassword(c.Request.Context(), ResetPasswordInput{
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
