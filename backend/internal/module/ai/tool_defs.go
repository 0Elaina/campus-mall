package ai

import openai "github.com/sashabaranov/go-openai"

func toolDefsFor(audience Audience) []openai.Tool {
	if audience == AudienceMerchant {
		return merchantToolDefs
	}
	return customerToolDefs
}

var customerToolDefs = []openai.Tool{
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "list_categories",
			Description: "查询当前启用的商品分类列表",
			Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "search_products",
			Description: "检索当前在售且分类启用的商品列表，支持关键字、分类、排序与价格上限(分)筛选",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"keyword":         map[string]any{"type": "string", "description": "商品名称或简介关键字"},
					"category_id":     map[string]any{"type": "string", "description": "分类 ID"},
					"max_price_cents": map[string]any{"type": "integer", "description": "最高价格(单位: 分，如 2000 表示 20 元)"},
					"sort":            map[string]any{"type": "string", "enum": []string{"newest", "price_asc", "price_desc", "sales_desc"}},
					"limit":           map[string]any{"type": "integer", "description": "返回数量(1~20，默认 10)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_store_info",
			Description: "查询店铺名称、营业状态(OPEN/CLOSED)、营业时间、自提点地址、联系电话和置顶公告",
			Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_my_orders",
			Description: "查询当前登录用户自己的订单列表与状态",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"status": map[string]any{"type": "string", "enum": []string{"PENDING_PAYMENT", "PAID", "COMPLETED", "CANCELLED"}},
					"limit":  map[string]any{"type": "integer", "description": "返回数量(1~10，默认 5)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_my_wallet",
			Description: "查询当前登录用户自己的模拟代币钱包余额(单位: 分)",
			Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
		},
	},
}

var merchantToolDefs = []openai.Tool{
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_stats_overview",
			Description: "查询经营概览核心指标(今日/累计成交额、退款额、净额、待办订单数、在售/低库存商品数、用户总数、充值总额与代币总余额)",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"low_stock_threshold": map[string]any{"type": "integer", "description": "低库存阈值(>=0，默认 10)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_stats_trends",
			Description: "查询近 7/14/30 个 UTC+8 自然日的经营趋势(成交单数、成交额、退款单数、退款额、净额、新增用户)",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"days": map[string]any{"type": "integer", "enum": []int{7, 14, 30}, "description": "统计天数，默认 7"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_top_products",
			Description: "查询热销商品排行，range 显式区分累计销量(all)与近期成交明细聚合(7d/14d/30d)",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"range": map[string]any{"type": "string", "enum": []string{"all", "7d", "14d", "30d"}},
					"limit": map[string]any{"type": "integer", "description": "返回数量(1~20，默认 10)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "list_low_stock_products",
			Description: "查询库存小于等于阈值的商品列表(含售罄商品)",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"max_stock": map[string]any{"type": "integer", "description": "库存阈值(>=0，默认 10)"},
					"limit":     map[string]any{"type": "integer", "description": "返回数量(1~30，默认 15)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "list_orders",
			Description: "查询平台最近订单列表",
			Parameters: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"status":           map[string]any{"type": "string", "enum": []string{"PENDING_PAYMENT", "PAID", "COMPLETED", "CANCELLED"}},
					"fulfillment_type": map[string]any{"type": "string", "enum": []string{"DELIVERY", "PICKUP"}},
					"order_no":         map[string]any{"type": "string"},
					"limit":            map[string]any{"type": "integer", "description": "返回数量(1~20，默认 10)"},
				},
			},
		},
	},
	{
		Type: openai.ToolTypeFunction,
		Function: &openai.FunctionDefinition{
			Name:        "get_store_info",
			Description: "查询店铺基础信息、营业状态与置顶公告",
			Parameters:  map[string]any{"type": "object", "properties": map[string]any{}},
		},
	},
}

func toolStatusMessage(name string) string {
	switch name {
	case "list_categories":
		return "正在查询商品分类..."
	case "search_products":
		return "正在检索在售商品..."
	case "get_store_info":
		return "正在查询店铺信息与公告..."
	case "get_my_orders":
		return "正在查询您的订单..."
	case "get_my_wallet":
		return "正在查询您的钱包余额..."
	case "get_stats_overview":
		return "正在汇总经营概览..."
	case "get_stats_trends":
		return "正在查询经营趋势..."
	case "get_top_products":
		return "正在统计热销商品..."
	case "list_low_stock_products":
		return "正在排查低库存商品..."
	case "list_orders":
		return "正在查询平台订单..."
	default:
		return "正在查询相关数据..."
	}
}
