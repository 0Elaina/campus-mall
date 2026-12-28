package auth

import (
	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type RegisterRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
	Nickname string `json:"nickname"`
}

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type RefreshRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

type LogoutRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

type OAuthAuthorizeRequest struct {
	ReturnTo string `json:"return_to"`
}

type OAuthAuthorizeVO struct {
	AuthorizeURL string `json:"authorize_url"`
	State        string `json:"state"`
}

type OAuthProvidersVO struct {
	Providers []pkgauth.AuthMethod `json:"providers"`
}

type OAuthExchangeRequest struct {
	Code string `json:"code" binding:"required"`
}

type OAuthBindConfirmRequest struct {
	Code string `json:"code" binding:"required"`
}

// ResultVO 认证成功响应视图，包含双令牌与当前账号信息。
type ResultVO struct {
	AccessToken      string     `json:"access_token"`
	AccessExpiresAt  string     `json:"access_expires_at"`
	RefreshToken     string     `json:"refresh_token"`
	RefreshExpiresAt string     `json:"refresh_expires_at"`
	Account          account.VO `json:"account"`
}

// ResultVOOf 将认证结果转换为对外响应 VO。
func ResultVOOf(r *Result) ResultVO {
	return ResultVO{
		AccessToken:      r.Tokens.AccessToken,
		AccessExpiresAt:  timex.FormatRFC3339(r.Tokens.AccessExpiresAt),
		RefreshToken:     r.Tokens.RefreshToken,
		RefreshExpiresAt: timex.FormatRFC3339(r.Tokens.RefreshExpiresAt),
		Account:          account.VOOf(r.Account, r.AuthMethods),
	}
}
