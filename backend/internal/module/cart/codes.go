package cart

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 购物车模块专属业务码，变量名与 code 字符串保持同名。
var (
	CART_ITEM_NOT_FOUND     = apicode.New(http.StatusNotFound, "CART_ITEM_NOT_FOUND", "购物车中不存在该商品")
	CART_LIMIT_EXCEEDED     = apicode.New(http.StatusConflict, "CART_LIMIT_EXCEEDED", "购物车商品种类已达上限")
	QUANTITY_LIMIT_EXCEEDED = apicode.New(http.StatusBadRequest, "QUANTITY_LIMIT_EXCEEDED", "单品购买数量超出上限")
)
