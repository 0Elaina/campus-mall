package order

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 订单模块专属业务码，变量名与 code 字符串保持同名。
var (
	ORDER_NOT_FOUND                = apicode.New(http.StatusNotFound, "ORDER_NOT_FOUND", "订单不存在")
	ORDER_EMPTY_ITEMS              = apicode.New(http.StatusBadRequest, "ORDER_EMPTY_ITEMS", "结算商品不能为空")
	ORDER_STATUS_INVALID           = apicode.New(http.StatusConflict, "ORDER_STATUS_INVALID", "当前订单状态不支持该操作")
	ORDER_PAY_EXPIRED              = apicode.New(http.StatusConflict, "ORDER_PAY_EXPIRED", "订单已超过支付时限")
	ORDER_IDEMPOTENCY_KEY_REQUIRED = apicode.New(http.StatusBadRequest, "ORDER_IDEMPOTENCY_KEY_REQUIRED", "缺少幂等键请求头 Idempotency-Key")
	ORDER_IDEMPOTENCY_CONFLICT     = apicode.New(http.StatusConflict, "ORDER_IDEMPOTENCY_CONFLICT", "幂等键冲突, 请求参数与历史记录不一致")
)
