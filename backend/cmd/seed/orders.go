package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
)

var demoZone = time.FixedZone("CST", 8*3600)

type rechargeSpec struct {
	TxNo        string
	Username    string
	AmountCents int64
	DaysAgo     int
	Remark      string
}

type orderLineSpec struct {
	ProductSlug string
	Quantity    int
}

type orderSpec struct {
	OrderNo        string
	Username       string
	Fulfillment    order.FulfillmentType
	Status         order.Status
	PickupCode     string
	CreatedDaysAgo int
	CreatedHour    int
	PaidDaysAgo    *int
	PaidHour       int
	DoneDaysAgo    *int
	DoneHour       int
	CancelActor    order.CancelActor
	CancelReason   string
	Remark         string
	Lines          []orderLineSpec
}

var demoRecharges = []rechargeSpec{
	{TxNo: "SEED-RECHARGE-01", Username: "demo_student", AmountCents: 30000, DaysAgo: 6, Remark: "演示初始充值"},
	{TxNo: "SEED-RECHARGE-02", Username: "demo_lily", AmountCents: 20000, DaysAgo: 3, Remark: "演示初始充值"},
}

func intPtr(v int) *int { return &v }

var demoOrders = []orderSpec{
	{
		OrderNo: "seed-order-001", Username: "demo_student", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusCompleted, CreatedDaysAgo: 6, CreatedHour: 12,
		PaidDaysAgo: intPtr(6), PaidHour: 12, DoneDaysAgo: intPtr(5), DoneHour: 13,
		Remark: "放宿舍门口即可",
		Lines:  []orderLineSpec{{ProductSlug: "cola-500", Quantity: 2}, {ProductSlug: "beef-noodles", Quantity: 2}},
	},
	{
		OrderNo: "seed-order-002", Username: "demo_student", Fulfillment: order.FulfillmentPickup,
		Status: order.StatusCompleted, PickupCode: "102488", CreatedDaysAgo: 5, CreatedHour: 18,
		PaidDaysAgo: intPtr(5), PaidHour: 18, DoneDaysAgo: intPtr(5), DoneHour: 19,
		Lines: []orderLineSpec{{ProductSlug: "fresh-milk", Quantity: 2}, {ProductSlug: "toast-bread", Quantity: 1}},
	},
	{
		OrderNo: "seed-order-003", Username: "demo_student", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusCompleted, CreatedDaysAgo: 4, CreatedHour: 15,
		PaidDaysAgo: intPtr(4), PaidHour: 15, DoneDaysAgo: intPtr(4), DoneHour: 16,
		Lines: []orderLineSpec{{ProductSlug: "tissue-pack", Quantity: 1}, {ProductSlug: "laundry-pods", Quantity: 1}},
	},
	{
		OrderNo: "seed-order-004", Username: "demo_lily", Fulfillment: order.FulfillmentPickup,
		Status: order.StatusCompleted, PickupCode: "204866", CreatedDaysAgo: 3, CreatedHour: 11,
		PaidDaysAgo: intPtr(3), PaidHour: 11, DoneDaysAgo: intPtr(3), DoneHour: 12,
		Lines: []orderLineSpec{{ProductSlug: "apple-4", Quantity: 1}, {ProductSlug: "greek-yogurt", Quantity: 2}},
	},
	{
		OrderNo: "seed-order-005", Username: "demo_lily", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusCompleted, CreatedDaysAgo: 2, CreatedHour: 20,
		PaidDaysAgo: intPtr(2), PaidHour: 20, DoneDaysAgo: intPtr(2), DoneHour: 21,
		Remark: "麻烦敲门",
		Lines:  []orderLineSpec{{ProductSlug: "spicy-noodles", Quantity: 2}, {ProductSlug: "gel-pen-black", Quantity: 1}},
	},
	{
		OrderNo: "seed-order-006", Username: "demo_student", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusCompleted, CreatedDaysAgo: 1, CreatedHour: 14,
		PaidDaysAgo: intPtr(1), PaidHour: 14, DoneDaysAgo: intPtr(1), DoneHour: 16,
		Lines: []orderLineSpec{{ProductSlug: "self-heat-rice", Quantity: 1}, {ProductSlug: "green-tea-500", Quantity: 2}},
	},
	{
		OrderNo: "seed-order-007", Username: "demo_lily", Fulfillment: order.FulfillmentPickup,
		Status: order.StatusCancelled, PickupCode: "306699", CreatedDaysAgo: 1, CreatedHour: 17,
		PaidDaysAgo: intPtr(1), PaidHour: 17, DoneDaysAgo: intPtr(0), DoneHour: 9,
		CancelActor: order.CancelActorBuyer, CancelReason: "临时有事不自提了",
		Lines: []orderLineSpec{{ProductSlug: "blueberry-box", Quantity: 1}, {ProductSlug: "cola-500", Quantity: 1}},
	},
	{
		OrderNo: "seed-order-008", Username: "demo_student", Fulfillment: order.FulfillmentPickup,
		Status: order.StatusPaid, PickupCode: "518822", CreatedDaysAgo: 0, CreatedHour: 10,
		PaidDaysAgo: intPtr(0), PaidHour: 10,
		Lines: []orderLineSpec{{ProductSlug: "mineral-water", Quantity: 4}, {ProductSlug: "notebook-b5", Quantity: 1}},
	},
	{
		OrderNo: "seed-order-009", Username: "demo_lily", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusPaid, CreatedDaysAgo: 0, CreatedHour: 11,
		PaidDaysAgo: intPtr(0), PaidHour: 11,
		Remark: "午休前送达",
		Lines:  []orderLineSpec{{ProductSlug: "banana-bunch", Quantity: 1}, {ProductSlug: "sticky-notes", Quantity: 2}},
	},
	{
		OrderNo: "seed-order-010", Username: "demo_student", Fulfillment: order.FulfillmentDelivery,
		Status: order.StatusPendingPayment, CreatedDaysAgo: 0, CreatedHour: 12,
		Remark: "演示待支付订单",
		Lines:  []orderLineSpec{{ProductSlug: "wet-wipes", Quantity: 1}, {ProductSlug: "potato-chips", Quantity: 1}},
	},
}

func seedOrdersAndWallets(
	ctx context.Context,
	tx *gorm.DB,
	users map[string]seededUser,
	products map[string]catalog.Product,
	now time.Time,
) (int, error) {
	balanceByAccount := make(map[int64]int64, len(users))
	walletByAccount := make(map[int64]wallet.Wallet, len(users))
	for _, u := range users {
		balanceByAccount[u.Account.ID] = u.Wallet.BalanceCents
		walletByAccount[u.Account.ID] = u.Wallet
	}

	for _, rs := range demoRecharges {
		u := users[rs.Username]
		var existing wallet.Transaction
		err := tx.WithContext(ctx).Where("tx_no = ?", rs.TxNo).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return 0, fmt.Errorf("查询演示充值流水 %s 失败: %w", rs.TxNo, err)
		}
		createdAt := localDayTimeUTC(now, rs.DaysAgo, 10, 15)
		balanceByAccount[u.Account.ID] += rs.AmountCents
		rec := wallet.Transaction{
			TxNo:              rs.TxNo,
			WalletID:          u.Wallet.ID,
			AccountID:         u.Account.ID,
			BizType:           wallet.BizTypeRecharge,
			BizNo:             rs.TxNo,
			Direction:         wallet.DirectionIn,
			AmountCents:       rs.AmountCents,
			BalanceAfterCents: balanceByAccount[u.Account.ID],
			IdempotencyKey:    rs.TxNo,
			OperatorID:        u.Account.ID,
			Remark:            rs.Remark,
			CreatedAt:         createdAt,
		}
		if err := tx.WithContext(ctx).Create(&rec).Error; err != nil {
			return 0, fmt.Errorf("创建演示充值流水 %s 失败: %w", rs.TxNo, err)
		}
	}

	salesDelta := make(map[int64]int)
	stockDeduct := make(map[int64]int)
	ordersCreated := 0
	for _, spec := range demoOrders {
		var existing order.Order
		err := tx.WithContext(ctx).Where("order_no = ?", spec.OrderNo).First(&existing).Error
		if err == nil {
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return 0, fmt.Errorf("查询演示订单 %s 失败: %w", spec.OrderNo, err)
		}

		u := users[spec.Username]
		addr := u.Addresses[0]
		createdAt := localDayTimeUTC(now, spec.CreatedDaysAgo, spec.CreatedHour, 10)
		payExpiresAt := createdAt.Add(15 * time.Minute)
		if spec.Status == order.StatusPendingPayment {
			// 演示待支付订单以当前时刻创建，并保留 2 小时支付窗口方便本地体验支付流程。
			createdAt = now.UTC()
			payExpiresAt = createdAt.Add(2 * time.Hour)
		}

		var (
			paidAt         *time.Time
			autoCompleteAt *time.Time
			completedAt    *time.Time
			cancelledAt    *time.Time
			payKey         string
		)
		updatedAt := createdAt
		if spec.PaidDaysAgo != nil {
			t := localDayTimeUTC(now, *spec.PaidDaysAgo, spec.PaidHour, 12)
			paidAt = &t
			updatedAt = t
			ac := t.Add(24 * time.Hour)
			autoCompleteAt = &ac
			payKey = "seed-pay-key-" + spec.OrderNo
		}
		if spec.Status == order.StatusCompleted && spec.DoneDaysAgo != nil {
			t := localDayTimeUTC(now, *spec.DoneDaysAgo, spec.DoneHour, 20)
			completedAt = &t
			updatedAt = t
		}
		if spec.Status == order.StatusCancelled && spec.DoneDaysAgo != nil {
			t := localDayTimeUTC(now, *spec.DoneDaysAgo, spec.DoneHour, 20)
			cancelledAt = &t
			updatedAt = t
		}

		items := make([]order.OrderItem, 0, len(spec.Lines))
		var totalAmount int64
		totalCount := 0
		for _, ls := range spec.Lines {
			p, ok := products[ls.ProductSlug]
			if !ok {
				return 0, fmt.Errorf("未找到演示商品 %s", ls.ProductSlug)
			}
			subtotal := p.PriceCents * int64(ls.Quantity)
			items = append(items, order.OrderItem{
				ProductID:      p.ID,
				ProductName:    p.Name,
				CoverPath:      p.CoverPath,
				UnitPriceCents: p.PriceCents,
				Quantity:       ls.Quantity,
				SubtotalCents:  subtotal,
				CreatedAt:      createdAt,
			})
			totalAmount += subtotal
			totalCount += ls.Quantity
		}

		o := order.Order{
			OrderNo:           spec.OrderNo,
			AccountID:         u.Account.ID,
			FulfillmentType:   spec.Fulfillment,
			Status:            spec.Status,
			TotalAmountCents:  totalAmount,
			ItemCount:         totalCount,
			RecipientName:     addr.RecipientName,
			RecipientPhone:    addr.Phone,
			PickupCode:        spec.PickupCode,
			Remark:            spec.Remark,
			IdempotencyKey:    "seed-create-key-" + spec.OrderNo,
			PayIdempotencyKey: payKey,
			PayExpiresAt:      payExpiresAt,
			PaidAt:            paidAt,
			AutoCompleteAt:    autoCompleteAt,
			CompletedAt:       completedAt,
			CancelledAt:       cancelledAt,
			CancelActor:       spec.CancelActor,
			CancelReason:      spec.CancelReason,
			CreatedAt:         createdAt,
			UpdatedAt:         updatedAt,
		}
		if spec.Fulfillment == order.FulfillmentDelivery {
			o.DeliveryBuilding = addr.Building
			o.DeliveryRoom = addr.Room
		}

		if err := tx.WithContext(ctx).Create(&o).Error; err != nil {
			return 0, fmt.Errorf("创建演示订单 %s 失败: %w", spec.OrderNo, err)
		}
		for i := range items {
			items[i].OrderID = o.ID
		}
		if err := tx.WithContext(ctx).Create(&items).Error; err != nil {
			return 0, fmt.Errorf("创建演示订单明细 %s 失败: %w", spec.OrderNo, err)
		}
		ordersCreated++

		if paidAt != nil {
			balanceByAccount[u.Account.ID] -= totalAmount
			payTx := wallet.Transaction{
				TxNo:              "SEED-PAY-" + spec.OrderNo,
				WalletID:          u.Wallet.ID,
				AccountID:         u.Account.ID,
				BizType:           wallet.BizTypeOrderPay,
				BizNo:             spec.OrderNo,
				Direction:         wallet.DirectionOut,
				AmountCents:       totalAmount,
				BalanceAfterCents: balanceByAccount[u.Account.ID],
				IdempotencyKey:    payKey,
				OperatorID:        u.Account.ID,
				Remark:            "订单支付 " + spec.OrderNo,
				CreatedAt:         *paidAt,
			}
			if err := tx.WithContext(ctx).Create(&payTx).Error; err != nil {
				return 0, fmt.Errorf("创建演示支付流水 %s 失败: %w", spec.OrderNo, err)
			}
		}

		if spec.Status == order.StatusCancelled && paidAt != nil && cancelledAt != nil {
			balanceByAccount[u.Account.ID] += totalAmount
			refundTx := wallet.Transaction{
				TxNo:              "SEED-REFUND-" + spec.OrderNo,
				WalletID:          u.Wallet.ID,
				AccountID:         u.Account.ID,
				BizType:           wallet.BizTypeOrderRefund,
				BizNo:             spec.OrderNo,
				Direction:         wallet.DirectionIn,
				AmountCents:       totalAmount,
				BalanceAfterCents: balanceByAccount[u.Account.ID],
				OperatorID:        u.Account.ID,
				Remark:            "订单退款 " + spec.OrderNo,
				CreatedAt:         *cancelledAt,
			}
			if err := tx.WithContext(ctx).Create(&refundTx).Error; err != nil {
				return 0, fmt.Errorf("创建演示退款流水 %s 失败: %w", spec.OrderNo, err)
			}
		}

		if spec.Status == order.StatusPendingPayment || spec.Status == order.StatusPaid || spec.Status == order.StatusCompleted {
			for _, item := range items {
				stockDeduct[item.ProductID] += item.Quantity
			}
		}
		if spec.Status == order.StatusPaid || spec.Status == order.StatusCompleted {
			for _, item := range items {
				salesDelta[item.ProductID] += item.Quantity
			}
		}
	}

	for accID, newBalance := range balanceByAccount {
		w := walletByAccount[accID]
		if newBalance != w.BalanceCents {
			if err := tx.WithContext(ctx).Model(&wallet.Wallet{}).
				Where("id = ?", w.ID).
				Updates(map[string]any{"balance_cents": newBalance, "updated_at": now}).Error; err != nil {
				return 0, fmt.Errorf("同步演示钱包余额失败: %w", err)
			}
		}
	}

	productRepo := catalog.NewProductRepo(tx)
	if len(stockDeduct) > 0 {
		deltas := make([]catalog.StockDelta, 0, len(stockDeduct))
		for pid, qty := range stockDeduct {
			deltas = append(deltas, catalog.StockDelta{ProductID: pid, Delta: qty})
		}
		ok, err := productRepo.DeductStockBatchIfVisible(ctx, deltas)
		if err != nil {
			return 0, fmt.Errorf("批量预扣演示商品库存失败: %w", err)
		}
		if !ok {
			return 0, errors.New("演示商品库存不足或状态不可售，无法完成预扣")
		}
	}
	if len(salesDelta) > 0 {
		deltas := make([]catalog.StockDelta, 0, len(salesDelta))
		for pid, delta := range salesDelta {
			deltas = append(deltas, catalog.StockDelta{ProductID: pid, Delta: delta})
		}
		if err := productRepo.AdjustSalesBatch(ctx, deltas); err != nil {
			return 0, fmt.Errorf("批量同步演示商品销量失败: %w", err)
		}
	}

	return ordersCreated, nil
}

func localDayTimeUTC(now time.Time, daysAgo, hour, minute int) time.Time {
	local := now.In(demoZone)
	y, m, d := local.Date()
	t := time.Date(y, m, d, hour, minute, 0, 0, demoZone).AddDate(0, 0, -daysAgo).UTC()
	if t.After(now) {
		return now.UTC()
	}
	return t
}
