package address

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type SaveRequest struct {
	RecipientName string `json:"recipient_name" binding:"required"`
	Phone         string `json:"phone" binding:"required"`
	Building      string `json:"building" binding:"required"`
	Room          string `json:"room" binding:"required"`
	IsDefault     *bool  `json:"is_default"`
}

// VO 收货地址响应视图，id 与 account_id 显式转为 string。
type VO struct {
	ID            string `json:"id"`
	AccountID     string `json:"account_id"`
	RecipientName string `json:"recipient_name"`
	Phone         string `json:"phone"`
	Building      string `json:"building"`
	Room          string `json:"room"`
	IsDefault     bool   `json:"is_default"`
	CreatedAt     string `json:"created_at"`
	UpdatedAt     string `json:"updated_at"`
}

func VOOf(a *Address) VO {
	return VO{
		ID:            strconv.FormatInt(a.ID, 10),
		AccountID:     strconv.FormatInt(a.AccountID, 10),
		RecipientName: a.RecipientName,
		Phone:         a.Phone,
		Building:      a.Building,
		Room:          a.Room,
		IsDefault:     a.IsDefault,
		CreatedAt:     timex.FormatRFC3339(a.CreatedAt),
		UpdatedAt:     timex.FormatRFC3339(a.UpdatedAt),
	}
}

func VOsOf(items []Address) []VO {
	vos := make([]VO, 0, len(items))
	for i := range items {
		vos = append(vos, VOOf(&items[i]))
	}
	return vos
}
