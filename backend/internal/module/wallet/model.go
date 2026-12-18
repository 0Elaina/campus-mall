package wallet

import "time"

// BizType 表示账务流水业务类型。
type BizType string

const (
	BizTypeRecharge    BizType = "RECHARGE"
	BizTypeOrderPay    BizType = "ORDER_PAY"
	BizTypeOrderRefund BizType = "ORDER_REFUND"
	BizTypeAdjust      BizType = "MANUAL_ADJUST"
)

// Direction 表示资金变动方向。
type Direction string

const (
	DirectionIn  Direction = "IN"
	DirectionOut Direction = "OUT"
)

// Wallet 对应 wallets 表，记录 C 端用户模拟代币账户余额（单位：分，100 = 1.00 代币 = ¥1.00）。
type Wallet struct {
	ID           int64     `gorm:"column:id;primaryKey;autoIncrement"`
	AccountID    int64     `gorm:"column:account_id;uniqueIndex;not null"`
	BalanceCents int64     `gorm:"column:balance_cents;not null"`
	CreatedAt    time.Time `gorm:"column:created_at;not null"`
	UpdatedAt    time.Time `gorm:"column:updated_at;not null"`
}

func (Wallet) TableName() string {
	return "wallets"
}

// Transaction 对应 wallet_transactions 表，不可变账务流水记录。
type Transaction struct {
	ID                int64     `gorm:"column:id;primaryKey;autoIncrement"`
	TxNo              string    `gorm:"column:tx_no;uniqueIndex;not null"`
	WalletID          int64     `gorm:"column:wallet_id;not null"`
	AccountID         int64     `gorm:"column:account_id;not null"`
	BizType           BizType   `gorm:"column:biz_type;not null"`
	BizNo             string    `gorm:"column:biz_no;not null"`
	Direction         Direction `gorm:"column:direction;not null"`
	AmountCents       int64     `gorm:"column:amount_cents;not null"`
	BalanceAfterCents int64     `gorm:"column:balance_after_cents;not null"`
	IdempotencyKey    string    `gorm:"column:idempotency_key;not null"`
	RequestHash       string    `gorm:"column:request_hash;not null"`
	OperatorID        int64     `gorm:"column:operator_id;not null"`
	Remark            string    `gorm:"column:remark;not null"`
	CreatedAt         time.Time `gorm:"column:created_at;not null"`
}

func (Transaction) TableName() string {
	return "wallet_transactions"
}
