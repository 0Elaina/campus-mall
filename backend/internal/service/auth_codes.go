package service

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 认证模块专属业务码，变量名与 code 字符串保持同名。
var (
	USERNAME_ALREADY_EXISTS = apicode.New(http.StatusConflict, "USERNAME_ALREADY_EXISTS", "用户名已存在")
	INVALID_CREDENTIALS     = apicode.New(http.StatusUnauthorized, "INVALID_CREDENTIALS", "用户名或密码错误")
	ACCOUNT_DISABLED        = apicode.New(http.StatusForbidden, "ACCOUNT_DISABLED", "账号已被禁用")
	INVALID_REFRESH_TOKEN   = apicode.New(http.StatusUnauthorized, "INVALID_REFRESH_TOKEN", "刷新令牌无效或已失效")
)
