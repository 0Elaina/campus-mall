package wallet

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 钱包模块专属业务码，变量名与 code 字符串保持同名。
var (
	WALLET_NOT_FOUND         = apicode.New(http.StatusNotFound, "WALLET_NOT_FOUND", "钱包不存在")
	INSUFFICIENT_BALANCE     = apicode.New(http.StatusConflict, "INSUFFICIENT_BALANCE", "钱包余额不足")
	IDEMPOTENCY_KEY_REQUIRED = apicode.New(http.StatusBadRequest, "IDEMPOTENCY_KEY_REQUIRED", "缺少幂等键请求头 Idempotency-Key")
	IDEMPOTENCY_CONFLICT     = apicode.New(http.StatusConflict, "IDEMPOTENCY_CONFLICT", "幂等键冲突, 请求参数与历史记录不一致")
	DUPLICATE_BIZ_TX         = apicode.New(http.StatusConflict, "DUPLICATE_BIZ_TX", "该业务单据已存在对应账务流水")
	BALANCE_OVERFLOW         = apicode.New(http.StatusBadRequest, "BALANCE_OVERFLOW", "钱包余额超出上限")
)
