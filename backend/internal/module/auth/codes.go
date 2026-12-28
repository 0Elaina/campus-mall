package auth

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 认证模块专属业务码，变量名与 code 字符串保持同名。
var (
	USERNAME_ALREADY_EXISTS     = apicode.New(http.StatusConflict, "USERNAME_ALREADY_EXISTS", "用户名已存在")
	INVALID_CREDENTIALS         = apicode.New(http.StatusUnauthorized, "INVALID_CREDENTIALS", "用户名或密码错误")
	INVALID_REFRESH_TOKEN       = apicode.New(http.StatusUnauthorized, "INVALID_REFRESH_TOKEN", "刷新令牌无效或已失效")
	OAUTH_PROVIDER_DISABLED     = apicode.New(http.StatusNotFound, "OAUTH_PROVIDER_DISABLED", "该第三方登录方式未启用")
	OAUTH_STATE_INVALID         = apicode.New(http.StatusBadRequest, "OAUTH_STATE_INVALID", "第三方授权已失效, 请重新发起登录")
	OAUTH_PROVIDER_DENIED       = apicode.New(http.StatusBadRequest, "OAUTH_PROVIDER_DENIED", "已取消第三方授权")
	OAUTH_PROVIDER_ERROR        = apicode.New(http.StatusBadGateway, "OAUTH_PROVIDER_ERROR", "第三方登录服务异常, 请稍后重试")
	OAUTH_EXCHANGE_CODE_INVALID = apicode.New(http.StatusUnauthorized, "OAUTH_EXCHANGE_CODE_INVALID", "登录交换码无效或已失效")
	OAUTH_FLOW_BUSY             = apicode.New(http.StatusServiceUnavailable, "OAUTH_FLOW_BUSY", "第三方登录请求过多, 请稍后重试")
)
