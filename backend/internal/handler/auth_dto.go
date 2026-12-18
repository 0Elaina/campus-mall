package handler

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
	"github.com/0Elaina/campus-mall/backend/internal/service"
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

// AccountVO 账号对外响应视图，id 显式转为 string，avatar_path 为相对路径。
type AccountVO struct {
	ID          string              `json:"id"`
	Username    string              `json:"username"`
	Nickname    string              `json:"nickname"`
	AvatarPath  string              `json:"avatar_path"`
	AccountType auth.AccountType    `json:"account_type"`
	Role        auth.Role           `json:"role"`
	Status      model.AccountStatus `json:"status"`
	CreatedAt   string              `json:"created_at"`
}

// AccountVOOf 将账号实体转换为对外响应 VO。
func AccountVOOf(a *model.UserAccount) AccountVO {
	return AccountVO{
		ID:          strconv.FormatInt(a.ID, 10),
		Username:    a.Username,
		Nickname:    a.Nickname,
		AvatarPath:  a.AvatarPath,
		AccountType: a.AccountType,
		Role:        a.Role,
		Status:      a.Status,
		CreatedAt:   timex.FormatRFC3339(a.CreatedAt),
	}
}

// AuthResultVO 认证成功响应视图，包含双令牌与当前账号信息。
type AuthResultVO struct {
	AccessToken      string    `json:"access_token"`
	AccessExpiresAt  string    `json:"access_expires_at"`
	RefreshToken     string    `json:"refresh_token"`
	RefreshExpiresAt string    `json:"refresh_expires_at"`
	Account          AccountVO `json:"account"`
}

// AuthResultVOOf 将认证结果转换为对外响应 VO。
func AuthResultVOOf(r *service.AuthResult) AuthResultVO {
	return AuthResultVO{
		AccessToken:      r.Tokens.AccessToken,
		AccessExpiresAt:  timex.FormatRFC3339(r.Tokens.AccessExpiresAt),
		RefreshToken:     r.Tokens.RefreshToken,
		RefreshExpiresAt: timex.FormatRFC3339(r.Tokens.RefreshExpiresAt),
		Account:          AccountVOOf(r.Account),
	}
}
