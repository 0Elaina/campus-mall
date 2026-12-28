package auth

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
)

// OAuthBind 发起当前 C 端账号的第三方绑定授权
// @Summary 发起第三方账号绑定
// @Tags Auth
// @Security BearerAuth
// @Param provider path string true "第三方提供方(github/google)"
// @Success 200 {object} apiresponse.ApiResponse{data=OAuthAuthorizeVO}
// @Router /auth/oauth/{provider}/binding [post]
func (h *Handler) OAuthBind(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}
	authorization, err := h.svc.StartOAuthBind(c.Request.Context(), principal.UserID, c.Param("provider"))
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	apiresponse.Success(c, OAuthAuthorizeVO{AuthorizeURL: authorization.URL, State: authorization.State})
}

// OAuthBindConfirm 在来源确认后完成当前 C 端账号的第三方绑定
// @Summary 确认第三方账号绑定
// @Tags Auth
// @Security BearerAuth
// @Param provider path string true "第三方提供方(github/google)"
// @Param body body OAuthBindConfirmRequest true "一次性待确认凭证"
// @Success 200 {object} apiresponse.ApiResponse{data=account.VO}
// @Router /auth/oauth/{provider}/binding/confirm [post]
func (h *Handler) OAuthBindConfirm(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}
	var req OAuthBindConfirmRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}
	if err := h.svc.ConfirmOAuthBind(c.Request.Context(), principal.UserID, c.Param("provider"), req.Code); err != nil {
		apiresponse.Error(c, err)
		return
	}
	acc, err := h.svc.CurrentAccount(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	methods, err := h.svc.AuthMethods(c.Request.Context(), acc)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	apiresponse.Success(c, account.VOOf(acc, methods))
}

// OAuthUnbind 解除当前 C 端账号的第三方绑定
// @Summary 解除第三方账号绑定
// @Tags Auth
// @Security BearerAuth
// @Param provider path string true "第三方提供方(github/google)"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /auth/oauth/{provider}/binding [delete]
func (h *Handler) OAuthUnbind(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}
	if err := h.svc.UnbindOAuth(c.Request.Context(), principal.UserID, c.Param("provider")); err != nil {
		apiresponse.Error(c, err)
		return
	}
	apiresponse.Success(c, nil)
}
