package order

import (
	"strconv"
	"time"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type DirectItemRequest struct {
	ProductID string `json:"product_id" binding:"required"`
	Quantity  *int   `json:"quantity" binding:"required"`
}

type CreateRequest struct {
	Source          string              `json:"source" binding:"required"`
	FulfillmentType string              `json:"fulfillment_type" binding:"required"`
	AddressID       string              `json:"address_id"`
	RecipientName   string              `json:"recipient_name"`
	RecipientPhone  string              `json:"recipient_phone"`
	Remark          string              `json:"remark"`
	Items           []DirectItemRequest `json:"items" binding:"omitempty,dive"`
}

type CancelRequest struct {
	Reason string `json:"reason"`
}

type BatchCompleteRequest struct {
	OrderNos []string `json:"order_nos" binding:"required"`
}

type BatchCompleteVO struct {
	CompletedCount int64 `json:"completed_count"`
}

type ListQuery struct {
	pagination.Query
	AccountID       string `form:"account_id"`
	Status          string `form:"status"`
	FulfillmentType string `form:"fulfillment_type"`
	OrderNo         string `form:"order_no"`
}

// ItemVO 订单商品明细响应视图，id 与 product_id 显式转为 string。
type ItemVO struct {
	ID             string `json:"id"`
	ProductID      string `json:"product_id"`
	ProductName    string `json:"product_name"`
	CoverPath      string `json:"cover_path"`
	UnitPriceCents int64  `json:"unit_price_cents"`
	Quantity       int    `json:"quantity"`
	SubtotalCents  int64  `json:"subtotal_cents"`
}

// OrderVO 订单响应视图，id 类字段显式转为 string。
type OrderVO struct {
	ID               string          `json:"id"`
	OrderNo          string          `json:"order_no"`
	AccountID        string          `json:"account_id"`
	FulfillmentType  FulfillmentType `json:"fulfillment_type"`
	Status           Status          `json:"status"`
	TotalAmountCents int64           `json:"total_amount_cents"`
	ItemCount        int             `json:"item_count"`
	RecipientName    string          `json:"recipient_name"`
	RecipientPhone   string          `json:"recipient_phone"`
	DeliveryBuilding string          `json:"delivery_building"`
	DeliveryRoom     string          `json:"delivery_room"`
	PickupCode       string          `json:"pickup_code"`
	Remark           string          `json:"remark"`
	PayExpiresAt     string          `json:"pay_expires_at"`
	PaidAt           string          `json:"paid_at,omitempty"`
	AutoCompleteAt   string          `json:"auto_complete_at,omitempty"`
	CompletedAt      string          `json:"completed_at,omitempty"`
	CancelledAt      string          `json:"cancelled_at,omitempty"`
	CancelActor      CancelActor     `json:"cancel_actor,omitempty"`
	CancelReason     string          `json:"cancel_reason,omitempty"`
	CreatedAt        string          `json:"created_at"`
	UpdatedAt        string          `json:"updated_at"`
	Items            []ItemVO        `json:"items"`
}

func ItemVOOf(item OrderItem) ItemVO {
	return ItemVO{
		ID:             strconv.FormatInt(item.ID, 10),
		ProductID:      strconv.FormatInt(item.ProductID, 10),
		ProductName:    item.ProductName,
		CoverPath:      item.CoverPath,
		UnitPriceCents: item.UnitPriceCents,
		Quantity:       item.Quantity,
		SubtotalCents:  item.SubtotalCents,
	}
}

func OrderVOOf(d *Detail) OrderVO {
	o := d.Order
	items := make([]ItemVO, 0, len(d.Items))
	for _, it := range d.Items {
		items = append(items, ItemVOOf(it))
	}
	return OrderVO{
		ID:               strconv.FormatInt(o.ID, 10),
		OrderNo:          o.OrderNo,
		AccountID:        strconv.FormatInt(o.AccountID, 10),
		FulfillmentType:  o.FulfillmentType,
		Status:           o.Status,
		TotalAmountCents: o.TotalAmountCents,
		ItemCount:        o.ItemCount,
		RecipientName:    o.RecipientName,
		RecipientPhone:   o.RecipientPhone,
		DeliveryBuilding: o.DeliveryBuilding,
		DeliveryRoom:     o.DeliveryRoom,
		PickupCode:       o.PickupCode,
		Remark:           o.Remark,
		PayExpiresAt:     timex.FormatRFC3339(o.PayExpiresAt),
		PaidAt:           formatOptionalTime(o.PaidAt),
		AutoCompleteAt:   formatOptionalTime(o.AutoCompleteAt),
		CompletedAt:      formatOptionalTime(o.CompletedAt),
		CancelledAt:      formatOptionalTime(o.CancelledAt),
		CancelActor:      o.CancelActor,
		CancelReason:     o.CancelReason,
		CreatedAt:        timex.FormatRFC3339(o.CreatedAt),
		UpdatedAt:        timex.FormatRFC3339(o.UpdatedAt),
		Items:            items,
	}
}

func OrderVOsOf(details []Detail) []OrderVO {
	vos := make([]OrderVO, 0, len(details))
	for i := range details {
		vos = append(vos, OrderVOOf(&details[i]))
	}
	return vos
}

func formatOptionalTime(t *time.Time) string {
	if t == nil {
		return ""
	}
	return timex.FormatRFC3339(*t)
}
