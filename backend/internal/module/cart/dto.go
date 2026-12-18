package cart

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type AddItemRequest struct {
	ProductID string `json:"product_id" binding:"required"`
	Quantity  *int   `json:"quantity" binding:"required"`
}

type UpdateQuantityRequest struct {
	Quantity *int `json:"quantity" binding:"required"`
}

type UpdateSelectedRequest struct {
	ProductIDs []string `json:"product_ids"`
	All        bool     `json:"all"`
	Selected   *bool    `json:"selected" binding:"required"`
}

type RemoveItemsRequest struct {
	ProductIDs []string `json:"product_ids" binding:"required"`
}

// ItemVO 购物车单品响应视图，id 与 product_id 显式转为 string。
type ItemVO struct {
	ID                string `json:"id"`
	ProductID         string `json:"product_id"`
	ProductName       string `json:"product_name"`
	CoverPath         string `json:"cover_path"`
	PriceCents        int64  `json:"price_cents"`
	Stock             int    `json:"stock"`
	Quantity          int    `json:"quantity"`
	SubtotalCents     int64  `json:"subtotal_cents"`
	Selected          bool   `json:"selected"`
	Available         bool   `json:"available"`
	UnavailableReason string `json:"unavailable_reason"`
	UpdatedAt         string `json:"updated_at"`
}

// CartVO 购物车完整响应视图，包含明细与实时可结算汇总。
type CartVO struct {
	Items               []ItemVO `json:"items"`
	TotalItems          int      `json:"total_items"`
	TotalQuantity       int      `json:"total_quantity"`
	UnavailableCount    int      `json:"unavailable_count"`
	SelectedQuantity    int      `json:"selected_quantity"`
	SelectedAmountCents int64    `json:"selected_amount_cents"`
	AllSelected         bool     `json:"all_selected"`
}

func ItemVOOf(item ComputedItem) ItemVO {
	return ItemVO{
		ID:                strconv.FormatInt(item.Detail.ID, 10),
		ProductID:         strconv.FormatInt(item.Detail.ProductID, 10),
		ProductName:       item.Detail.ProductName,
		CoverPath:         item.Detail.CoverPath,
		PriceCents:        item.Detail.PriceCents,
		Stock:             item.Detail.Stock,
		Quantity:          item.Detail.Quantity,
		SubtotalCents:     item.SubtotalCents,
		Selected:          item.Detail.Selected,
		Available:         item.Available,
		UnavailableReason: item.UnavailableReason,
		UpdatedAt:         timex.FormatRFC3339(item.Detail.UpdatedAt),
	}
}

func CartVOOf(s *CartSnapshot) CartVO {
	vos := make([]ItemVO, 0, len(s.Items))
	for _, item := range s.Items {
		vos = append(vos, ItemVOOf(item))
	}
	return CartVO{
		Items:               vos,
		TotalItems:          s.TotalItems,
		TotalQuantity:       s.TotalQuantity,
		UnavailableCount:    s.UnavailableCount,
		SelectedQuantity:    s.SelectedQuantity,
		SelectedAmountCents: s.SelectedAmountCents,
		AllSelected:         s.AllSelected,
	}
}
