package ai

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	openai "github.com/sashabaranov/go-openai"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/stats"
	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/idparse"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/pagination"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/strx"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/timex"
)

type orderItemSummary struct {
	ProductName    string `json:"product_name"`
	UnitPriceCents int64  `json:"unit_price_cents"`
	Quantity       int    `json:"quantity"`
	SubtotalCents  int64  `json:"subtotal_cents"`
}

// orderSummary 仅向外部模型提供订单非敏感业务字段，剔除姓名、手机号、地址、取货码及备注等 PII。
type orderSummary struct {
	OrderNo          string                `json:"order_no"`
	FulfillmentType  order.FulfillmentType `json:"fulfillment_type"`
	Status           order.Status          `json:"status"`
	TotalAmountCents int64                 `json:"total_amount_cents"`
	ItemCount        int                   `json:"item_count"`
	CreatedAt        string                `json:"created_at"`
	PaidAt           string                `json:"paid_at,omitempty"`
	CompletedAt      string                `json:"completed_at,omitempty"`
	CancelledAt      string                `json:"cancelled_at,omitempty"`
	CancelActor      order.CancelActor     `json:"cancel_actor,omitempty"`
	Items            []orderItemSummary    `json:"items"`
}

func orderSummariesOf(details []order.Detail) []orderSummary {
	out := make([]orderSummary, 0, len(details))
	for _, d := range details {
		o := d.Order
		items := make([]orderItemSummary, 0, len(d.Items))
		for _, it := range d.Items {
			items = append(items, orderItemSummary{
				ProductName:    it.ProductName,
				UnitPriceCents: it.UnitPriceCents,
				Quantity:       it.Quantity,
				SubtotalCents:  it.SubtotalCents,
			})
		}
		s := orderSummary{
			OrderNo:          o.OrderNo,
			FulfillmentType:  o.FulfillmentType,
			Status:           o.Status,
			TotalAmountCents: o.TotalAmountCents,
			ItemCount:        o.ItemCount,
			CreatedAt:        timex.FormatRFC3339(o.CreatedAt),
			CancelActor:      o.CancelActor,
			Items:            items,
		}
		if o.PaidAt != nil {
			s.PaidAt = timex.FormatRFC3339(*o.PaidAt)
		}
		if o.CompletedAt != nil {
			s.CompletedAt = timex.FormatRFC3339(*o.CompletedAt)
		}
		if o.CancelledAt != nil {
			s.CancelledAt = timex.FormatRFC3339(*o.CancelledAt)
		}
		out = append(out, s)
	}
	return out
}

const maxRecommendedProducts = 6

type toolDeps struct {
	categories *catalog.CategoryService
	products   *catalog.ProductService
	stores     *store.Service
	orders     *order.Service
	wallets    *wallet.Service
	stats      *stats.Service
}

type toolSession struct {
	audience   Audience
	userID     int64
	deps       toolDeps
	usedTools  []string
	usedSet    map[string]struct{}
	products   []ProductCardVO
	productSet map[string]struct{}
}

func newToolSession(audience Audience, userID int64, deps toolDeps) *toolSession {
	return &toolSession{
		audience:   audience,
		userID:     userID,
		deps:       deps,
		usedSet:    make(map[string]struct{}),
		productSet: make(map[string]struct{}),
	}
}

func (ts *toolSession) recordTool(name string) {
	if _, ok := ts.usedSet[name]; ok {
		return
	}
	ts.usedSet[name] = struct{}{}
	ts.usedTools = append(ts.usedTools, name)
}

func (ts *toolSession) collectProduct(p catalog.Product) {
	if len(ts.products) >= maxRecommendedProducts {
		return
	}
	card := productCardOf(p)
	if _, ok := ts.productSet[card.ProductID]; ok {
		return
	}
	ts.productSet[card.ProductID] = struct{}{}
	ts.products = append(ts.products, card)
}

func (ts *toolSession) execute(ctx context.Context, call openai.ToolCall) string {
	name := call.Function.Name
	ts.recordTool(name)

	var (
		res any
		err error
	)
	if ts.audience == AudienceMerchant {
		res, err = ts.execMerchantTool(ctx, name, call.Function.Arguments)
	} else {
		res, err = ts.execCustomerTool(ctx, name, call.Function.Arguments)
	}
	if err != nil {
		return marshalJSON(map[string]string{"error": err.Error()})
	}
	return marshalJSON(res)
}

func (ts *toolSession) execCustomerTool(ctx context.Context, name, rawArgs string) (any, error) {
	switch name {
	case "list_categories":
		items, err := ts.deps.categories.List(ctx, true)
		if err != nil {
			return nil, err
		}
		return catalog.CategoryVOsOf(items), nil

	case "search_products":
		var args struct {
			Keyword       string `json:"keyword"`
			CategoryID    string `json:"category_id"`
			MaxPriceCents *int64 `json:"max_price_cents"`
			Sort          string `json:"sort"`
			Limit         int    `json:"limit"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}

		var catID *int64
		if strx.HasText(args.CategoryID) {
			parsed, err := idparse.Parse(args.CategoryID)
			if err != nil {
				return nil, fmt.Errorf("无效的分类 ID")
			}
			catID = &parsed
		}

		limit := clampLimit(args.Limit, 10, 20)
		res, err := ts.deps.products.List(ctx, catalog.ListProductsInput{
			CategoryID:    catID,
			Keyword:       args.Keyword,
			MaxPriceCents: args.MaxPriceCents,
			Sort:          args.Sort,
			OnlyVisible:   true,
			Page:          pagination.Query{Page: 1, PageSize: limit},
		})
		if err != nil {
			return nil, err
		}

		for _, p := range res.Items {
			ts.collectProduct(p)
		}
		return catalog.ProductVOsOf(res.Items), nil

	case "get_store_info":
		s, err := ts.deps.stores.Get(ctx)
		if err != nil {
			return nil, err
		}
		return store.StoreVOOf(s), nil

	case "get_my_orders":
		var args struct {
			Status string `json:"status"`
			Limit  int    `json:"limit"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		uid := ts.userID
		res, err := ts.deps.orders.List(ctx, order.ListInput{
			AccountID: &uid,
			Status:    args.Status,
			Page:      pagination.Query{Page: 1, PageSize: clampLimit(args.Limit, 5, 10)},
		}, true)
		if err != nil {
			return nil, err
		}
		return orderSummariesOf(res.Items), nil

	case "get_my_wallet":
		w, err := ts.deps.wallets.GetMyWallet(ctx, ts.userID)
		if err != nil {
			return nil, err
		}
		return wallet.WalletVOOf(w), nil

	default:
		return nil, fmt.Errorf("未知或无权限的工具: %s", name)
	}
}

func (ts *toolSession) execMerchantTool(ctx context.Context, name, rawArgs string) (any, error) {
	switch name {
	case "get_stats_overview":
		var args struct {
			LowStockThreshold *int `json:"low_stock_threshold"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		return ts.deps.stats.Overview(ctx, args.LowStockThreshold)

	case "get_stats_trends":
		var args struct {
			Days *int `json:"days"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		return ts.deps.stats.Trends(ctx, args.Days)

	case "get_top_products":
		var args struct {
			Range string `json:"range"`
			Limit *int   `json:"limit"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		if args.Limit != nil {
			v := clampLimit(*args.Limit, 10, 20)
			args.Limit = &v
		}
		return ts.deps.stats.TopProducts(ctx, args.Range, args.Limit)

	case "list_low_stock_products":
		var args struct {
			MaxStock *int `json:"max_stock"`
			Limit    int  `json:"limit"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		threshold := 10
		if args.MaxStock != nil && *args.MaxStock >= 0 {
			threshold = *args.MaxStock
		}
		res, err := ts.deps.products.List(ctx, catalog.ListProductsInput{
			MaxStock:    &threshold,
			OnlyVisible: false,
			Page:        pagination.Query{Page: 1, PageSize: clampLimit(args.Limit, 15, 30)},
		})
		if err != nil {
			return nil, err
		}
		return catalog.ProductVOsOf(res.Items), nil

	case "list_orders":
		var args struct {
			Status          string `json:"status"`
			FulfillmentType string `json:"fulfillment_type"`
			OrderNo         string `json:"order_no"`
			Limit           int    `json:"limit"`
		}
		if err := decodeArgs(rawArgs, &args); err != nil {
			return nil, fmt.Errorf("参数格式错误: %w", err)
		}
		res, err := ts.deps.orders.List(ctx, order.ListInput{
			Status:          args.Status,
			FulfillmentType: args.FulfillmentType,
			OrderNo:         args.OrderNo,
			Page:            pagination.Query{Page: 1, PageSize: clampLimit(args.Limit, 10, 20)},
		}, false)
		if err != nil {
			return nil, err
		}
		return orderSummariesOf(res.Items), nil

	case "get_store_info":
		s, err := ts.deps.stores.Get(ctx)
		if err != nil {
			return nil, err
		}
		return store.StoreVOOf(s), nil

	default:
		return nil, fmt.Errorf("未知或无权限的工具: %s", name)
	}
}

func decodeArgs(raw string, out any) error {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || trimmed == "{}" {
		return nil
	}
	return json.Unmarshal([]byte(trimmed), out)
}

func clampLimit(val, fallback, max int) int {
	if val <= 0 {
		return fallback
	}
	if val > max {
		return max
	}
	return val
}

func marshalJSON(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		return `{"error":"序列化工具结果失败"}`
	}
	return string(b)
}
