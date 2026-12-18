package handler

import (
	"github.com/0Elaina/campus-mall/backend/internal/model"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
)

type UpdateProfileRequest struct {
	Nickname string `json:"nickname" binding:"required"`
}

type ChangePasswordRequest struct {
	OldPassword string `json:"old_password" binding:"required"`
	NewPassword string `json:"new_password" binding:"required"`
}

type ListAccountsQuery struct {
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

// AccountVOsOf 将账号实体切片批量转换为对外响应 VO 列表。
func AccountVOsOf(items []model.UserAccount) []AccountVO {
	vos := make([]AccountVO, 0, len(items))
	for i := range items {
		vos = append(vos, AccountVOOf(&items[i]))
	}
	return vos
}
