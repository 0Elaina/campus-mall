package handler

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/service"
)

// AuthHandler 处理账号注册、登录、会话刷新、登出及当前账号查询请求。
type AuthHandler struct {
	authSvc *service.AuthService
}

func NewAuthHandler(authSvc *service.AuthService) *AuthHandler {
	return &AuthHandler{authSvc: authSvc}
}

// Register C 端账号注册
// @Summary 注册 C 端账号
// @Tags Auth
// @Param body body RegisterRequest true "注册信息"
// @Success 200 {object} apiresponse.ApiResponse{data=AuthResultVO}
// @Router /auth/register [post]
func (h *AuthHandler) Register(c *gin.Context) {
	var req RegisterRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	result, err := h.authSvc.Register(c.Request.Context(), service.RegisterInput{
		Username: req.Username,
		Password: req.Password,
		Nickname: req.Nickname,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, AuthResultVOOf(result))
}

// Login 按目标端账号类型处理登录请求（路由层分别挂载 C 端与 B 端登录路径）
// @Summary 账号登录
// @Tags Auth
// @Param body body LoginRequest true "登录凭证"
// @Success 200 {object} apiresponse.ApiResponse{data=AuthResultVO}
// @Router /auth/login [post]
func (h *AuthHandler) Login(expectedAccountType auth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req LoginRequest
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}

		result, err := h.authSvc.Login(c.Request.Context(), service.LoginInput{
			Username:            req.Username,
			Password:            req.Password,
			ExpectedAccountType: expectedAccountType,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, AuthResultVOOf(result))
	}
}

// Refresh 刷新并轮换双令牌
// @Summary 刷新访问令牌
// @Tags Auth
// @Param body body RefreshRequest true "刷新令牌"
// @Success 200 {object} apiresponse.ApiResponse{data=AuthResultVO}
// @Router /auth/refresh [post]
func (h *AuthHandler) Refresh(c *gin.Context) {
	var req RefreshRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	result, err := h.authSvc.Refresh(c.Request.Context(), req.RefreshToken)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, AuthResultVOOf(result))
}

// Logout 吊销当前刷新令牌对应的会话
// @Summary 退出登录
// @Tags Auth
// @Param body body LogoutRequest true "刷新令牌"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /auth/logout [post]
func (h *AuthHandler) Logout(c *gin.Context) {
	var req LogoutRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	if err := h.authSvc.Logout(c.Request.Context(), req.RefreshToken); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}

// Me 获取当前已认证账号信息
// @Summary 获取当前账号信息
// @Tags Auth
// @Success 200 {object} apiresponse.ApiResponse{data=AccountVO}
// @Router /auth/me [get]
func (h *AuthHandler) Me(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	account, err := h.authSvc.CurrentAccount(c.Request.Context(), principal.UserID)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, AccountVOOf(account))
}
