package store

import "github.com/0Elaina/campus-mall/backend/internal/pkg/timex"

type UpdateRequest struct {
	Name          string `json:"name" binding:"required"`
	Status        string `json:"status" binding:"required"`
	BusinessHours string `json:"business_hours"`
	PickupAddress string `json:"pickup_address"`
	ContactPhone  string `json:"contact_phone"`
	Notice        string `json:"notice"`
}

// StoreVO 店铺信息与置顶公告响应视图。
type StoreVO struct {
	Name          string `json:"name"`
	Status        Status `json:"status"`
	BusinessHours string `json:"business_hours"`
	PickupAddress string `json:"pickup_address"`
	ContactPhone  string `json:"contact_phone"`
	Notice        string `json:"notice"`
	UpdatedAt     string `json:"updated_at"`
}

func StoreVOOf(s *Settings) StoreVO {
	return StoreVO{
		Name:          s.Name,
		Status:        s.Status,
		BusinessHours: s.BusinessHours,
		PickupAddress: s.PickupAddress,
		ContactPhone:  s.ContactPhone,
		Notice:        s.Notice,
		UpdatedAt:     timex.FormatRFC3339(s.UpdatedAt),
	}
}
