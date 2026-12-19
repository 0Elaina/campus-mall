package ai

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"unicode/utf8"

	openai "github.com/sashabaranov/go-openai"

	"github.com/0Elaina/campus-mall/backend/internal/config"
	"github.com/0Elaina/campus-mall/backend/internal/module/catalog"
	"github.com/0Elaina/campus-mall/backend/internal/module/order"
	"github.com/0Elaina/campus-mall/backend/internal/module/stats"
	"github.com/0Elaina/campus-mall/backend/internal/module/store"
	"github.com/0Elaina/campus-mall/backend/internal/module/wallet"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const (
	maxHistoryMessages = 20
	maxMessageRunes    = 2000
)

// StreamEmitter 定义 SSE 事件推送回调接口。
type StreamEmitter interface {
	Status(ev StatusEvent) error
	Delta(ev DeltaEvent) error
	Done(ev DoneEvent) error
}

// Service 编排双端 AI 流式对话、输入校验与多轮只读 Function Calling 循环。
type Service struct {
	cfg    config.AIConfig
	client *Client
	tools  toolDeps
}

func NewService(
	cfg config.AIConfig,
	categories *catalog.CategoryService,
	products *catalog.ProductService,
	stores *store.Service,
	orders *order.Service,
	wallets *wallet.Service,
	statsSvc *stats.Service,
) *Service {
	var client *Client
	if cfg.Enabled {
		client = NewClient(cfg)
	}
	return &Service{
		cfg:    cfg,
		client: client,
		tools: toolDeps{
			categories: categories,
			products:   products,
			stores:     stores,
			orders:     orders,
			wallets:    wallets,
			stats:      statsSvc,
		},
	}
}

// Prepare 在开启 SSE 响应流前校验功能开关、消息列表合法性并注入服务端系统提示词。
func (s *Service) Prepare(audience Audience, raw []MessageItem) ([]openai.ChatCompletionMessage, error) {
	if !s.cfg.Enabled || s.client == nil {
		return nil, bizerr.New(AI_DISABLED)
	}
	if len(raw) == 0 || len(raw) > maxHistoryMessages {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "messages",
			Message: fmt.Sprintf("条数必须在 1 到 %d 之间", maxHistoryMessages),
		})
	}

	messages := make([]openai.ChatCompletionMessage, 0, len(raw)+1)
	messages = append(messages, openai.ChatCompletionMessage{
		Role:    openai.ChatMessageRoleSystem,
		Content: systemPromptFor(audience),
	})

	for i, item := range raw {
		role := strings.TrimSpace(item.Role)
		if role != openai.ChatMessageRoleUser && role != openai.ChatMessageRoleAssistant {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   fmt.Sprintf("messages[%d].role", i),
				Message: "仅允许取值 user 或 assistant",
			})
		}
		content := strings.TrimSpace(item.Content)
		if content == "" {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   fmt.Sprintf("messages[%d].content", i),
				Message: "不能为空",
			})
		}
		if utf8.RuneCountInString(content) > maxMessageRunes {
			return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   fmt.Sprintf("messages[%d].content", i),
				Message: fmt.Sprintf("长度不能超过 %d 个字符", maxMessageRunes),
			})
		}
		messages = append(messages, openai.ChatCompletionMessage{
			Role:    role,
			Content: content,
		})
	}

	if messages[len(messages)-1].Role != openai.ChatMessageRoleUser {
		return nil, bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   "messages",
			Message: "最后一条消息必须为用户提问(role=user)",
		})
	}
	return messages, nil
}

// Stream 执行多轮流式工具调用循环，通过 emitter 实时推送 status/delta/done 事件。
func (s *Service) Stream(ctx context.Context, audience Audience, userID int64, messages []openai.ChatCompletionMessage, emit StreamEmitter) error {
	if !s.cfg.Enabled || s.client == nil {
		return bizerr.New(AI_DISABLED)
	}

	toolDefs := toolDefsFor(audience)
	session := newToolSession(audience, userID, s.tools)
	onDelta := func(content string) error {
		return emit.Delta(DeltaEvent{Content: content})
	}

	completed := false
	for step := 0; step < s.cfg.MaxToolSteps; step++ {
		reply, err := s.client.StreamChat(ctx, messages, toolDefs, "auto", onDelta)
		if err != nil {
			if errors.Is(err, context.Canceled) {
				return err
			}
			slog.WarnContext(ctx, "调用上游 AI 模型失败", "audience", audience, "step", step, "error", err)
			return bizerr.Wrap(AI_UPSTREAM_ERROR, err)
		}

		if len(reply.ToolCalls) == 0 {
			completed = true
			break
		}

		messages = append(messages, reply)
		for _, call := range reply.ToolCalls {
			if err := emit.Status(StatusEvent{
				Tool:    call.Function.Name,
				Message: toolStatusMessage(call.Function.Name),
			}); err != nil {
				return err
			}
			result := session.execute(ctx, call)
			messages = append(messages, openai.ChatCompletionMessage{
				Role:       openai.ChatMessageRoleTool,
				ToolCallID: call.ID,
				Content:    result,
			})
		}
	}

	if !completed {
		if _, err := s.client.StreamChat(ctx, messages, toolDefs, "none", onDelta); err != nil {
			if errors.Is(err, context.Canceled) {
				return err
			}
			slog.WarnContext(ctx, "调用上游 AI 模型总结失败", "audience", audience, "error", err)
			return bizerr.Wrap(AI_UPSTREAM_ERROR, err)
		}
	}

	usedTools := session.usedTools
	if usedTools == nil {
		usedTools = []string{}
	}
	products := session.products
	if products == nil {
		products = []ProductCardVO{}
	}
	return emit.Done(DoneEvent{
		UsedTools:           usedTools,
		RecommendedProducts: products,
	})
}
