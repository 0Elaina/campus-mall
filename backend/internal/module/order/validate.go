package order

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strings"
	"unicode/utf8"

	"gorm.io/gorm"

	"github.com/0Elaina/campus-mall/backend/internal/module/account"
	"github.com/0Elaina/campus-mall/backend/internal/module/cart"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	pkgauth "github.com/0Elaina/campus-mall/backend/internal/pkg/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const (
	orderRemarkMaxLen      = 120
	orderIdempotencyMaxLen = 64
	orderRecipientMaxLen   = 32
	orderDirectItemsMaxLen = 50
)

var pickupPhoneRegex = regexp.MustCompile(`^1[3-9]\d{9}$`)

func normalizeDirectItems(raw []DirectItemInput) ([]DirectItemInput, error) {
	if len(raw) == 0 {
		return nil, bizerr.New(ORDER_EMPTY_ITEMS)
	}
	if len(raw) > orderDirectItemsMaxLen {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "items",
			Message: fmt.Sprintf("单次最多结算 %d 种商品", orderDirectItemsMaxLen),
		})
	}

	merged := make(map[int64]int, len(raw))
	for _, item := range raw {
		if item.ProductID <= 0 {
			return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "无效的商品 ID")
		}
		if item.Quantity < 1 {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "quantity",
				Message: "必须大于或等于 1",
			})
		}
		nextQty := merged[item.ProductID] + item.Quantity
		if nextQty > cart.MaxItemQuantity {
			return nil, bizerr.New(cart.QUANTITY_LIMIT_EXCEEDED)
		}
		merged[item.ProductID] = nextQty
	}

	items := make([]DirectItemInput, 0, len(merged))
	for pid, qty := range merged {
		items = append(items, DirectItemInput{ProductID: pid, Quantity: qty})
	}
	sort.Slice(items, func(i, j int) bool { return items[i].ProductID < items[j].ProductID })
	return items, nil
}

func validatePickupContact(rawName, rawPhone string) (string, string, error) {
	name := strings.TrimSpace(rawName)
	if name == "" {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_name",
			Message: "到店自提必须填写联系人姓名",
		})
	}
	if utf8.RuneCountInString(name) > orderRecipientMaxLen {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_name",
			Message: fmt.Sprintf("不能超过 %d 个字符", orderRecipientMaxLen),
		})
	}
	phone := strings.TrimSpace(rawPhone)
	if !pickupPhoneRegex.MatchString(phone) {
		return "", "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "recipient_phone",
			Message: "请输入有效的 11 位手机号码",
		})
	}
	return name, phone, nil
}

func normalizeIdempotencyKey(raw string) (string, error) {
	key := strings.TrimSpace(raw)
	if key == "" {
		return "", bizerr.New(ORDER_IDEMPOTENCY_KEY_REQUIRED)
	}
	if len(key) > orderIdempotencyMaxLen {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "idempotency_key",
			Message: fmt.Sprintf("长度不能超过 %d 个字符", orderIdempotencyMaxLen),
		})
	}
	for i := 0; i < len(key); i++ {
		if key[i] < 0x21 || key[i] > 0x7e {
			return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   "idempotency_key",
				Message: "仅允许可见 ASCII 字符且不能包含空白",
			})
		}
	}
	return key, nil
}

func hashCreateRequest(
	source Source,
	fulfillment FulfillmentType,
	addressID *int64,
	name, phone, remark string,
	items []DirectItemInput,
) string {
	var b strings.Builder
	fmt.Fprintf(&b, "%s|%s|%s|%s|%s|", source, fulfillment, name, phone, remark)
	if addressID != nil {
		fmt.Fprintf(&b, "%d|", *addressID)
	} else {
		b.WriteString("0|")
	}
	for _, it := range items {
		fmt.Fprintf(&b, "%d:%d,", it.ProductID, it.Quantity)
	}
	sum := sha256.Sum256([]byte(b.String()))
	return hex.EncodeToString(sum[:])
}

func parseSource(raw string) (Source, error) {
	s := Source(strings.TrimSpace(raw))
	if s != SourceCart && s != SourceDirect {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "source",
			Message: "必须是以下取值之一: CART DIRECT",
		})
	}
	return s, nil
}

func parseFulfillmentType(raw string) (FulfillmentType, error) {
	f := FulfillmentType(strings.TrimSpace(raw))
	if f != FulfillmentDelivery && f != FulfillmentPickup {
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "fulfillment_type",
			Message: "必须是以下取值之一: DELIVERY PICKUP",
		})
	}
	return f, nil
}

func parseOptionalFulfillmentType(raw string) (FulfillmentType, error) {
	if strings.TrimSpace(raw) == "" {
		return "", nil
	}
	return parseFulfillmentType(raw)
}

func parseOrderStatus(raw string) (Status, error) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", nil
	}
	s := Status(trimmed)
	switch s {
	case StatusPendingPayment, StatusPaid, StatusCompleted, StatusCancelled:
		return s, nil
	default:
		return "", bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "status",
			Message: "必须是以下取值之一: PENDING_PAYMENT PAID COMPLETED CANCELLED",
		})
	}
}

func ensureActiveCustomer(ctx context.Context, accounts *account.Repo, accountID int64) error {
	acc, err := accounts.FindByID(ctx, accountID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return bizerr.New(account.ACCOUNT_NOT_FOUND)
		}
		return fmt.Errorf("查询账号失败: %w", err)
	}
	if acc.AccountType != pkgauth.AccountTypeUser {
		return bizerr.New(account.ACCOUNT_NOT_FOUND)
	}
	if !acc.IsActive() {
		return bizerr.New(account.ACCOUNT_DISABLED)
	}
	return nil
}
