package apicode

import "net/http"

// ApiCode 统一业务码，包含 HTTP 状态码、业务码字符串与默认提示文案。
// 公共业务码定义在此包中，各业务模块可调用 New 定义各自的专属业务码。
type ApiCode struct {
	HTTPStatus int
	Code       string
	Message    string
}

// New 构造一个业务码。
func New(httpStatus int, code, message string) ApiCode {
	return ApiCode{
		HTTPStatus: httpStatus,
		Code:       code,
		Message:    message,
	}
}

var (
	SUCCESS            = New(http.StatusOK, "SUCCESS", "响应成功")
	BAD_REQUEST        = New(http.StatusBadRequest, "BAD_REQUEST", "请求格式错误")
	VALIDATION_ERROR   = New(http.StatusBadRequest, "VALIDATION_ERROR", "参数校验失败")
	UNAUTHORIZED       = New(http.StatusUnauthorized, "UNAUTHORIZED", "未登录或认证失效")
	TOKEN_EXPIRED      = New(http.StatusUnauthorized, "TOKEN_EXPIRED", "登录凭证已过期")
	FORBIDDEN          = New(http.StatusForbidden, "FORBIDDEN", "无权限访问")
	NOT_FOUND          = New(http.StatusNotFound, "NOT_FOUND", "资源不存在")
	METHOD_NOT_ALLOWED = New(http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "不支持的请求方法")
	CONFLICT           = New(http.StatusConflict, "CONFLICT", "资源冲突")
	INTERNAL_ERROR     = New(http.StatusInternalServerError, "INTERNAL_ERROR", "服务器内部错误")
)
