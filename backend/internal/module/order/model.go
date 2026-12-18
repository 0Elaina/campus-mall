package order

import "time"

// FulfillmentType 表示订单履约方式。
type FulfillmentType string

const (
	FulfillmentDelivery FulfillmentType = "DELIVERY"
	FulfillmentPickup   FulfillmentType = "PICKUP"
)

// Source 表示下单商品来源。
type Source string

const (
	SourceCart   Source = "CART"
	SourceDirect Source = "DIRECT"
)

// Status 表示订单生命周期状态（极简 4 态）。
type Status string

const (
	StatusPendingPayment Status = "PENDING_PAYMENT"
	StatusPaid           Status = "PAID"
	StatusCompleted      Status = "COMPLETED"
	StatusCancelled      Status = "CANCELLED"
)

// CancelActor 表示订单取消触发方。
type CancelActor string

const (
	CancelActorBuyer    CancelActor = "BUYER"
	CancelActorMerchant CancelActor = "MERCHANT"
	CancelActorSystem   CancelActor = "SYSTEM"
)

// Order 对应 orders 表，存储订单主信息、收货/自提快照及流转时间线。
type Order struct {
	ID                int64           `gorm:"column:id;primaryKey;autoIncrement"`
	OrderNo           string          `gorm:"column:order_no;uniqueIndex;not null"`
	AccountID         int64           `gorm:"column:account_id;not null"`
	FulfillmentType   FulfillmentType `gorm:"column:fulfillment_type;not null"`
	Status            Status          `gorm:"column:status;not null"`
	TotalAmountCents  int64           `gorm:"column:total_amount_cents;not null"`
	ItemCount         int             `gorm:"column:item_count;not null"`
	RecipientName     string          `gorm:"column:recipient_name;not null"`
	RecipientPhone    string          `gorm:"column:recipient_phone;not null"`
	DeliveryBuilding  string          `gorm:"column:delivery_building;not null"`
	DeliveryRoom      string          `gorm:"column:delivery_room;not null"`
	PickupCode        string          `gorm:"column:pickup_code;not null"`
	Remark            string          `gorm:"column:remark;not null"`
	IdempotencyKey    string          `gorm:"column:idempotency_key;not null"`
	RequestHash       string          `gorm:"column:request_hash;not null"`
	PayIdempotencyKey string          `gorm:"column:pay_idempotency_key;not null"`
	PayExpiresAt      time.Time       `gorm:"column:pay_expires_at;not null"`
	PaidAt            *time.Time      `gorm:"column:paid_at"`
	AutoCompleteAt    *time.Time      `gorm:"column:auto_complete_at"`
	CompletedAt       *time.Time      `gorm:"column:completed_at"`
	CancelledAt       *time.Time      `gorm:"column:cancelled_at"`
	CancelActor       CancelActor     `gorm:"column:cancel_actor;not null"`
	CancelReason      string          `gorm:"column:cancel_reason;not null"`
	CreatedAt         time.Time       `gorm:"column:created_at;not null"`
	UpdatedAt         time.Time       `gorm:"column:updated_at;not null"`
}

func (Order) TableName() string {
	return "orders"
}

// OrderItem 对应 order_items 表，存储下单时固化的商品名称、封面与单价快照。
type OrderItem struct {
	ID             int64     `gorm:"column:id;primaryKey;autoIncrement"`
	OrderID        int64     `gorm:"column:order_id;not null"`
	ProductID      int64     `gorm:"column:product_id;not null"`
	ProductName    string    `gorm:"column:product_name;not null"`
	CoverPath      string    `gorm:"column:cover_path;not null"`
	UnitPriceCents int64     `gorm:"column:unit_price_cents;not null"`
	Quantity       int       `gorm:"column:quantity;not null"`
	SubtotalCents  int64     `gorm:"column:subtotal_cents;not null"`
	CreatedAt      time.Time `gorm:"column:created_at;not null"`
}

func (OrderItem) TableName() string {
	return "order_items"
}

// Detail 聚合订单主记录及其明细列表。
type Detail struct {
	Order *Order
	Items []OrderItem
}
