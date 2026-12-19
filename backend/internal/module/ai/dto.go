package ai

import (
	"strconv"

	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
)

// MessageItem 表示前端传入的单轮历史对话消息。
type MessageItem struct {
	Role    string `json:"role" binding:"required"`
	Content string `json:"content" binding:"required"`
}

// ChatRequest 定义 AI 流式对话请求体（无状态多轮）。
type ChatRequest struct {
	Messages []MessageItem `json:"messages" binding:"required,dive"`
}

// ProductCardVO 表示对话结束后随 done 事件附带的真实在售商品摘要卡片。
type ProductCardVO struct {
	ProductID  string `json:"product_id"`
	Name       string `json:"name"`
	CoverPath  string `json:"cover_path"`
	PriceCents int64  `json:"price_cents"`
	Stock      int    `json:"stock"`
}

func productCardOf(p catalog.Product) ProductCardVO {
	return ProductCardVO{
		ProductID:  strconv.FormatInt(p.ID, 10),
		Name:       p.Name,
		CoverPath:  p.CoverPath,
		PriceCents: p.PriceCents,
		Stock:      p.Stock,
	}
}

// StatusEvent 表示 SSE status 事件载荷。
type StatusEvent struct {
	Tool    string `json:"tool"`
	Message string `json:"message"`
}

// DeltaEvent 表示 SSE delta 事件载荷。
type DeltaEvent struct {
	Content string `json:"content"`
}

// DoneEvent 表示 SSE done 事件载荷。
type DoneEvent struct {
	UsedTools           []string        `json:"used_tools"`
	RecommendedProducts []ProductCardVO `json:"recommended_products"`
}

// ErrorEvent 表示进入 SSE 流后的 error 事件载荷。
type ErrorEvent struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}
