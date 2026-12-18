package address

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 收货地址模块专属业务码，变量名与 code 字符串保持同名。
var (
	ADDRESS_NOT_FOUND      = apicode.New(http.StatusNotFound, "ADDRESS_NOT_FOUND", "收货地址不存在")
	ADDRESS_LIMIT_EXCEEDED = apicode.New(http.StatusConflict, "ADDRESS_LIMIT_EXCEEDED", "收货地址数量已达上限")
)
