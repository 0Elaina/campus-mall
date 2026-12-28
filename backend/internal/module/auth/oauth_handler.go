package auth

import (
	"errors"
	"log/slog"
	"net/http"
	"net/url"

	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const oauthCallbackPath = "/auth/oauth/callback"

// OAuthProviders 查询已启用的第三方登录方式
// @Summary 查询已启用的第三方登录方式
// @Tags Auth
// @Success 200 {object} apiresponse.ApiResponse{data=OAuthProvidersVO}
// @Router /auth/oauth/providers [get]
func (h *Handler) OAuthProviders(c *gin.Context) {
	apiresponse.Success(c, OAuthProvidersVO{Providers: h.svc.EnabledOAuthProviders()})
}

// OAuthAuthorize 发起 C 端第三方登录或注册授权
// @Summary 发起第三方登录授权
// @Tags Auth
// @Param provider path string true "第三方提供方(github/google)"
// @Param body body OAuthAuthorizeRequest false "登录后站内回跳路径"
// @Success 200 {object} apiresponse.ApiResponse{data=OAuthAuthorizeVO}
// @Router /auth/oauth/{provider}/authorize [post]
func (h *Handler) OAuthAuthorize(c *gin.Context) {
	var req OAuthAuthorizeRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}
	authorization, err := h.svc.StartOAuthLogin(c.Request.Context(), c.Param("provider"), req.ReturnTo)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	apiresponse.Success(c, OAuthAuthorizeVO{AuthorizeURL: authorization.URL, State: authorization.State})
}

// OAuthCallback 接收第三方授权回调并跳转回 Web 结果页
// @Summary 第三方授权回调
// @Tags Auth
// @Param provider path string true "第三方提供方(github/google)"
// @Param state query string true "一次性授权状态"
// @Param code query string false "提供方授权码"
// @Param error query string false "提供方返回的错误"
// @Success 302 "跳转至 Web 结果页"
// @Router /auth/oauth/{provider}/callback [get]
func (h *Handler) OAuthCallback(c *gin.Context) {
	result, err := h.svc.CompleteOAuthCallback(
		c.Request.Context(),
		c.Param("provider"),
		c.Query("state"),
		c.Query("code"),
		c.Query("error"),
	)
	target := buildOAuthRedirectURL(h.svc.OAuthWebBaseURL(), result, err)
	c.Redirect(http.StatusFound, target)
}

// OAuthExchange 使用一次性交换码换取双令牌会话
// @Summary 兑换第三方登录会话
// @Tags Auth
// @Param body body OAuthExchangeRequest true "一次性登录交换码"
// @Success 200 {object} apiresponse.ApiResponse{data=ResultVO}
// @Router /auth/oauth/exchange [post]
func (h *Handler) OAuthExchange(c *gin.Context) {
	var req OAuthExchangeRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}
	result, err := h.svc.ExchangeOAuthCode(c.Request.Context(), req.Code)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}
	apiresponse.Success(c, ResultVOOf(result))
}

func buildOAuthRedirectURL(webBaseURL string, result OAuthCallbackResult, callbackErr error) string {
	query := url.Values{}
	if callbackErr == nil {
		switch result.Intent {
		case OAuthIntentLogin:
			query.Set("status", "success")
			query.Set("return_to", result.ReturnTo)
			query.Set("provider", string(result.Provider))
			query.Set("state", result.State)
			fragment := url.Values{"code": {result.ExchangeCode}}.Encode()
			return webBaseURL + oauthCallbackPath + "?" + query.Encode() + "#" + fragment
		case OAuthIntentBind:
			query.Set("status", "bound")
			query.Set("provider", string(result.Provider))
			query.Set("state", result.State)
			return webBaseURL + oauthCallbackPath + "?" + query.Encode()
		}
	}
	query.Set("status", "error")
	query.Set("error", oauthErrorCode(callbackErr))
	if result.Intent != "" {
		query.Set("intent", string(result.Intent))
	}
	if result.Provider != "" {
		query.Set("provider", string(result.Provider))
	}
	if result.State != "" {
		query.Set("state", result.State)
	}
	return webBaseURL + oauthCallbackPath + "?" + query.Encode()
}

func oauthErrorCode(err error) string {
	if err == nil {
		return apicode.INTERNAL_ERROR.Code
	}
	var bizErr *bizerr.Error
	if errors.As(err, &bizErr) {
		if bizErr.Code.HTTPStatus >= http.StatusInternalServerError {
			slog.Error("第三方登录回调业务异常", "code", bizErr.Code.Code, "error", bizErr)
		}
		return bizErr.Code.Code
	}
	slog.Error("第三方登录回调未处理异常", "error", err)
	return apicode.INTERNAL_ERROR.Code
}
