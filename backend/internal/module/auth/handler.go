package auth

import (
	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
)

// Handler 处理账号注册、登录、会话刷新、登出及当前账号查询请求。
type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// Register C 端账号注册
// @Summary 注册 C 端账号
// @Tags Auth
// @Param body body RegisterRequest true "注册信息"
// @Success 200 {object} apiresponse.ApiResponse{data=ResultVO}
// @Router /auth/register [post]
func (h *Handler) Register(c *gin.Context) {
	var req RegisterRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	result, err := h.svc.Register(c.Request.Context(), RegisterInput{
		Username: req.Username,
		Password: req.Password,
		Nickname: req.Nickname,
	})
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ResultVOOf(result))
}

// Login 按目标端账号类型处理登录请求（路由层分别挂载 C 端与 B 端登录路径）
// @Summary 账号登录
// @Tags Auth
// @Param body body LoginRequest true "登录凭证"
// @Success 200 {object} apiresponse.ApiResponse{data=ResultVO}
// @Router /auth/login [post]
// @Router /admin/auth/login [post]
func (h *Handler) Login(expectedAccountType pkgauth.AccountType) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req LoginRequest
		if err := apiresponse.BindJSON(c, &req); err != nil {
			apiresponse.Error(c, err)
			return
		}

		result, err := h.svc.Login(c.Request.Context(), LoginInput{
			Username:            req.Username,
			Password:            req.Password,
			ExpectedAccountType: expectedAccountType,
		})
		if err != nil {
			apiresponse.Error(c, err)
			return
		}

		apiresponse.Success(c, ResultVOOf(result))
	}
}

// Refresh 刷新并轮换双令牌
// @Summary 刷新访问令牌
// @Tags Auth
// @Param body body RefreshRequest true "刷新令牌"
// @Success 200 {object} apiresponse.ApiResponse{data=ResultVO}
// @Router /auth/refresh [post]
func (h *Handler) Refresh(c *gin.Context) {
	var req RefreshRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	result, err := h.svc.Refresh(c.Request.Context(), req.RefreshToken)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, ResultVOOf(result))
}

// Logout 吊销当前刷新令牌对应的会话
// @Summary 退出登录
// @Tags Auth
// @Param body body LogoutRequest true "刷新令牌"
// @Success 200 {object} apiresponse.ApiResponse
// @Router /auth/logout [post]
func (h *Handler) Logout(c *gin.Context) {
	var req LogoutRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	if err := h.svc.Logout(c.Request.Context(), req.RefreshToken); err != nil {
		apiresponse.Error(c, err)
		return
	}

	apiresponse.Success(c, nil)
}

// Me 获取当前已认证账号信息
// @Summary 获取当前账号信息
// @Tags Auth
// @Security BearerAuth
// @Success 200 {object} apiresponse.ApiResponse{data=account.VO}
// @Router /auth/me [get]
func (h *Handler) Me(c *gin.Context) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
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
