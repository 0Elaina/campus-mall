package account

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 账号模块专属业务码，变量名与 code 字符串保持同名。
var (
	ACCOUNT_DISABLED             = apicode.New(http.StatusForbidden, "ACCOUNT_DISABLED", "账号已被禁用")
	ACCOUNT_NOT_FOUND            = apicode.New(http.StatusNotFound, "ACCOUNT_NOT_FOUND", "账号不存在")
	INVALID_OLD_PASSWORD         = apicode.New(http.StatusBadRequest, "INVALID_OLD_PASSWORD", "原密码错误")
	PASSWORD_UNCHANGED           = apicode.New(http.StatusBadRequest, "PASSWORD_UNCHANGED", "新密码不能与原密码相同")
	PASSWORD_NOT_CONFIGURED      = apicode.New(http.StatusConflict, "PASSWORD_NOT_CONFIGURED", "该账号未设置本地密码, 不支持密码修改或重置")
	OAUTH_IDENTITY_ALREADY_BOUND = apicode.New(http.StatusConflict, "OAUTH_IDENTITY_ALREADY_BOUND", "该第三方账号已绑定其他账号")
	OAUTH_PROVIDER_ALREADY_BOUND = apicode.New(http.StatusConflict, "OAUTH_PROVIDER_ALREADY_BOUND", "当前账号已绑定该平台的另一个第三方账号, 请先解绑")
	LAST_AUTH_METHOD             = apicode.New(http.StatusConflict, "LAST_AUTH_METHOD", "至少需要保留一种登录方式, 无法解绑最后一个登录方式")
)
