package ai

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// AI 模块专属业务码，变量名与 code 字符串保持同名。
var (
	AI_DISABLED       = apicode.New(http.StatusServiceUnavailable, "AI_DISABLED", "AI 助手功能未启用")
	AI_UPSTREAM_ERROR = apicode.New(http.StatusBadGateway, "AI_UPSTREAM_ERROR", "AI 服务响应异常, 请稍后重试")
)
