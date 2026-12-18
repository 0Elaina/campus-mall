package catalog

import (
	"net/http"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// 商品目录模块专属业务码，变量名与 code 字符串保持同名。
var (
	CATEGORY_NOT_FOUND   = apicode.New(http.StatusNotFound, "CATEGORY_NOT_FOUND", "商品分类不存在")
	CATEGORY_NAME_EXISTS = apicode.New(http.StatusConflict, "CATEGORY_NAME_EXISTS", "商品分类名称已存在")
	CATEGORY_IN_USE      = apicode.New(http.StatusConflict, "CATEGORY_IN_USE", "分类下存在商品, 无法删除")
	PRODUCT_NOT_FOUND    = apicode.New(http.StatusNotFound, "PRODUCT_NOT_FOUND", "商品不存在")
	INSUFFICIENT_STOCK   = apicode.New(http.StatusConflict, "INSUFFICIENT_STOCK", "商品库存不足")
)
