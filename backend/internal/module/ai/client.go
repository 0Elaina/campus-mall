package ai

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"

	openai "github.com/sashabaranov/go-openai"

	"github.com/0Elaina/campus-mall/backend/internal/config"
)

// Client 封装基于 github.com/sashabaranov/go-openai 的 OpenAI 兼容流式对话客户端。
type Client struct {
	sdk             *openai.Client
	model           string
	reasoningEffort string
}

func NewClient(cfg config.AIConfig) *Client {
	sdkCfg := openai.DefaultConfig(strings.TrimSpace(cfg.APIKey))
	sdkCfg.BaseURL = strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	sdkCfg.HTTPClient = &http.Client{Timeout: cfg.Timeout}
	return &Client{
		sdk:             openai.NewClientWithConfig(sdkCfg),
		model:           strings.TrimSpace(cfg.Model),
		reasoningEffort: strings.TrimSpace(cfg.ReasoningEffort),
	}
}

// StreamChat 发起流式 chat completions 请求，实时回调文本分片并拼接返回完整工具调用列表。
func (c *Client) StreamChat(
	ctx context.Context,
	messages []openai.ChatCompletionMessage,
	tools []openai.Tool,
	toolChoice any,
	onDelta func(content string) error,
) (openai.ChatCompletionMessage, error) {
	stream, err := c.sdk.CreateChatCompletionStream(ctx, openai.ChatCompletionRequest{
		Model:           c.model,
		Messages:        messages,
		Tools:           tools,
		ToolChoice:      toolChoice,
		ReasoningEffort: c.reasoningEffort,
		Stream:          true,
	})
	if err != nil {
		return openai.ChatCompletionMessage{}, fmt.Errorf("请求上游模型流式接口失败: %w", err)
	}
	defer stream.Close()

	var (
		contentBuilder   strings.Builder
		reasoningBuilder strings.Builder
		finishReason     openai.FinishReason
	)
	toolMap := make(map[int]*openai.ToolCall)

	for {
		resp, err := stream.Recv()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return openai.ChatCompletionMessage{}, fmt.Errorf("读取模型流式响应失败: %w", err)
		}
		if len(resp.Choices) == 0 {
			continue
		}

		choice := resp.Choices[0]
		if choice.FinishReason != "" && choice.FinishReason != openai.FinishReasonNull {
			finishReason = choice.FinishReason
		}

		delta := choice.Delta
		if delta.ReasoningContent != "" {
			reasoningBuilder.WriteString(delta.ReasoningContent)
		}
		if delta.Content != "" {
			contentBuilder.WriteString(delta.Content)
			if onDelta != nil {
				if err := onDelta(delta.Content); err != nil {
					return openai.ChatCompletionMessage{}, err
				}
			}
		}

		for _, tc := range delta.ToolCalls {
			idx := 0
			if tc.Index != nil {
				idx = *tc.Index
			}
			entry, ok := toolMap[idx]
			if !ok {
				entry = &openai.ToolCall{Type: openai.ToolTypeFunction}
				toolMap[idx] = entry
			}
			if tc.ID != "" {
				entry.ID = tc.ID
			}
			if tc.Type != "" {
				entry.Type = tc.Type
			}
			if tc.Function.Name != "" {
				entry.Function.Name += tc.Function.Name
			}
			if tc.Function.Arguments != "" {
				entry.Function.Arguments += tc.Function.Arguments
			}
		}
	}

	if finishReason == openai.FinishReasonLength {
		return openai.ChatCompletionMessage{}, errors.New("上游模型输出达到长度上限被截断")
	}
	if finishReason == openai.FinishReasonContentFilter {
		return openai.ChatCompletionMessage{}, errors.New("上游模型输出触发内容安全过滤")
	}

	var calls []openai.ToolCall
	if len(toolMap) > 0 {
		if finishReason != openai.FinishReasonToolCalls && finishReason != openai.FinishReasonStop {
			return openai.ChatCompletionMessage{}, fmt.Errorf("上游模型工具调用异常终止(finish_reason=%q)", finishReason)
		}
		indices := make([]int, 0, len(toolMap))
		for idx := range toolMap {
			indices = append(indices, idx)
		}
		sort.Ints(indices)
		calls = make([]openai.ToolCall, 0, len(indices))
		for _, idx := range indices {
			call := *toolMap[idx]
			args := strings.TrimSpace(call.Function.Arguments)
			if args != "" && !json.Valid([]byte(args)) {
				return openai.ChatCompletionMessage{}, fmt.Errorf("上游模型工具 %s 参数 JSON 不完整", call.Function.Name)
			}
			calls = append(calls, call)
		}
	} else if finishReason != openai.FinishReasonStop {
		return openai.ChatCompletionMessage{}, fmt.Errorf("上游模型流式响应异常终止(finish_reason=%q)", finishReason)
	}

	return openai.ChatCompletionMessage{
		Role:             openai.ChatMessageRoleAssistant,
		Content:          contentBuilder.String(),
		ReasoningContent: reasoningBuilder.String(),
		ToolCalls:        calls,
	}, nil
}
