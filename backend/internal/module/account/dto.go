package account

import (
	"strconv"

	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type UpdateProfileRequest struct {
	Nickname string `json:"nickname" binding:"required"`
}

type ChangePasswordRequest struct {
	OldPassword string `json:"old_password" binding:"required"`
	NewPassword string `json:"new_password" binding:"required"`
}

type ListQuery struct {
	pagination.Query
	Keyword string `form:"keyword"`
	Status  string `form:"status"`
}

type BatchUpdateStatusRequest struct {
	IDs    []string `json:"ids" binding:"required"`
	Status string   `json:"status" binding:"required"`
}

type BatchUpdateStatusVO struct {
	UpdatedCount int64 `json:"updated_count"`
}

type ResetPasswordRequest struct {
	NewPassword string `json:"new_password" binding:"required"`
}

// VO 账号对外响应视图，id 显式转为 string，avatar_path 为相对路径。
type VO struct {
	ID          string               `json:"id"`
	Username    string               `json:"username"`
	Nickname    string               `json:"nickname"`
	AvatarPath  string               `json:"avatar_path"`
	AccountType pkgauth.AccountType  `json:"account_type"`
	Role        pkgauth.Role         `json:"role"`
	Status      Status               `json:"status"`
	AuthMethods []pkgauth.AuthMethod `json:"auth_methods"`
	CreatedAt   string               `json:"created_at"`
}

// VOOf 将账号实体转换为对外响应 VO。
func VOOf(a *UserAccount, authMethods []pkgauth.AuthMethod) VO {
	methods := make([]pkgauth.AuthMethod, len(authMethods))
	copy(methods, authMethods)
	return VO{
		ID:          strconv.FormatInt(a.ID, 10),
		Username:    a.Username,
		Nickname:    a.Nickname,
		AvatarPath:  a.AvatarPath,
		AccountType: a.AccountType,
		Role:        a.Role,
		Status:      a.Status,
		AuthMethods: methods,
		CreatedAt:   timex.FormatRFC3339(a.CreatedAt),
	}
}

// VOsOf 将账号实体切片批量转换为对外响应 VO 列表。
func VOsOf(items []UserAccount, methodsByAccount map[int64][]pkgauth.AuthMethod) []VO {
	vos := make([]VO, 0, len(items))
	for i := range items {
		vos = append(vos, VOOf(&items[i], methodsByAccount[items[i].ID]))
	}
	return vos
}
