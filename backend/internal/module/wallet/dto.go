package wallet

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type RechargeRequest struct {
	AmountCents *int64 `json:"amount_cents" binding:"required"`
	Remark      string `json:"remark"`
}

type AdjustRequest struct {
	DeltaCents *int64 `json:"delta_cents" binding:"required"`
	Remark     string `json:"remark" binding:"required"`
}

type ListTransactionsQuery struct {
	pagination.Query
	AccountID string `form:"account_id"`
	BizType   string `form:"biz_type"`
	Direction string `form:"direction"`
	TxNo      string `form:"tx_no"`
	BizNo     string `form:"biz_no"`
}

// WalletVO 钱包账户响应视图，id 类字段显式转为 string。
type WalletVO struct {
	ID           string `json:"id"`
	AccountID    string `json:"account_id"`
	BalanceCents int64  `json:"balance_cents"`
	UpdatedAt    string `json:"updated_at"`
}

func WalletVOOf(w *Wallet) WalletVO {
	return WalletVO{
		ID:           strconv.FormatInt(w.ID, 10),
		AccountID:    strconv.FormatInt(w.AccountID, 10),
		BalanceCents: w.BalanceCents,
		UpdatedAt:    timex.FormatRFC3339(w.UpdatedAt),
	}
}

// TransactionVO 不可变账务流水响应视图，id 类字段显式转为 string。
type TransactionVO struct {
	ID                string    `json:"id"`
	TxNo              string    `json:"tx_no"`
	WalletID          string    `json:"wallet_id"`
	AccountID         string    `json:"account_id"`
	BizType           BizType   `json:"biz_type"`
	BizNo             string    `json:"biz_no"`
	Direction         Direction `json:"direction"`
	AmountCents       int64     `json:"amount_cents"`
	BalanceAfterCents int64     `json:"balance_after_cents"`
	OperatorID        string    `json:"operator_id"`
	Remark            string    `json:"remark"`
	CreatedAt         string    `json:"created_at"`
}

func TransactionVOOf(t *Transaction) TransactionVO {
	return TransactionVO{
		ID:                strconv.FormatInt(t.ID, 10),
		TxNo:              t.TxNo,
		WalletID:          strconv.FormatInt(t.WalletID, 10),
		AccountID:         strconv.FormatInt(t.AccountID, 10),
		BizType:           t.BizType,
		BizNo:             t.BizNo,
		Direction:         t.Direction,
		AmountCents:       t.AmountCents,
		BalanceAfterCents: t.BalanceAfterCents,
		OperatorID:        strconv.FormatInt(t.OperatorID, 10),
		Remark:            t.Remark,
		CreatedAt:         timex.FormatRFC3339(t.CreatedAt),
	}
}

func TransactionVOsOf(items []Transaction) []TransactionVO {
	vos := make([]TransactionVO, 0, len(items))
	for i := range items {
		vos = append(vos, TransactionVOOf(&items[i]))
	}
	return vos
}

// MutationVO 资金变动接口响应视图，包含最新钱包余额与本次流水记录。
type MutationVO struct {
	Wallet      WalletVO      `json:"wallet"`
	Transaction TransactionVO `json:"transaction"`
}

func MutationVOOf(r *MutationResult) MutationVO {
	return MutationVO{
		Wallet:      WalletVOOf(r.Wallet),
		Transaction: TransactionVOOf(r.Transaction),
	}
}
