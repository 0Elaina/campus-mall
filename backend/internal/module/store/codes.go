package store

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 店铺模块专属业务码，变量名与 code 字符串保持同名。
var (
	STORE_CLOSED = apicode.New(http.StatusConflict, "STORE_CLOSED", "当前店铺已打烊, 暂停接受新订单")
)
