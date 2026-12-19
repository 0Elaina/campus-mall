package ai

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/0Elaina/campus-mall/backend/internal/middleware"
	authmod "github.com/0Elaina/campus-mall/backend/internal/module/auth"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/apiresponse"
)

// Handler 处理 C 端导购客服与 B 端经营问答的 SSE 流式请求。
type Handler struct {
	svc  *Service
	auth *authmod.Service
}

func NewHandler(svc *Service, auth *authmod.Service) *Handler {
	return &Handler{svc: svc, auth: auth}
}

// ChatCustomer C 端智能导购与客服流式对话
// @Summary C 端 AI 流式导购对话
// @Tags AI
// @Security BearerAuth
// @Produce text/event-stream
// @Param body body ChatRequest true "多轮对话消息(最后一条须为 user)"
// @Success 200 {string} string "SSE 流(事件: status/delta/done/error)"
// @Router /ai/chat [post]
func (h *Handler) ChatCustomer(c *gin.Context) {
	h.handleChat(c, AudienceCustomer)
}

// ChatMerchant B 端只读经营问答流式对话
// @Summary B 端 AI 流式经营问答
// @Tags AI
// @Security BearerAuth
// @Produce text/event-stream
// @Param body body ChatRequest true "多轮对话消息(最后一条须为 user)"
// @Success 200 {string} string "SSE 流(事件: status/delta/done/error)"
// @Router /admin/ai/chat [post]
func (h *Handler) ChatMerchant(c *gin.Context) {
	h.handleChat(c, AudienceMerchant)
}

func (h *Handler) handleChat(c *gin.Context, audience Audience) {
	principal, ok := middleware.CurrentPrincipal(c)
	if !ok {
		apiresponse.ErrorWithCode(c, apicode.UNAUTHORIZED)
		return
	}

	if _, err := h.auth.CurrentAccount(c.Request.Context(), principal.UserID); err != nil {
		apiresponse.Error(c, err)
		return
	}

	var req ChatRequest
	if err := apiresponse.BindJSON(c, &req); err != nil {
		apiresponse.Error(c, err)
		return
	}

	messages, err := h.svc.Prepare(audience, req.Messages)
	if err != nil {
		apiresponse.Error(c, err)
		return
	}

	c.Header("Content-Type", "text/event-stream; charset=utf-8")
	c.Header("Cache-Control", "no-cache")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")
	c.Status(http.StatusOK)

	emitter := &sseEmitter{w: c.Writer}
	c.Writer.Flush()

	if err := h.svc.Stream(c.Request.Context(), audience, principal.UserID, messages, emitter); err != nil {
		if errors.Is(err, context.Canceled) {
			return
		}
		_ = emitter.write("error", ErrorEvent{
			Code:    AI_UPSTREAM_ERROR.Code,
			Message: AI_UPSTREAM_ERROR.Message,
		})
	}
}

type sseEmitter struct {
	w gin.ResponseWriter
}

func (e *sseEmitter) Status(ev StatusEvent) error {
	return e.write("status", ev)
}

func (e *sseEmitter) Delta(ev DeltaEvent) error {
	return e.write("delta", ev)
}

func (e *sseEmitter) Done(ev DoneEvent) error {
	return e.write("done", ev)
}

func (e *sseEmitter) write(event string, payload any) error {
	data, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	if _, err := fmt.Fprintf(e.w, "event: %s\ndata: %s\n\n", event, data); err != nil {
		return err
	}
	e.w.Flush()
	return nil
}
