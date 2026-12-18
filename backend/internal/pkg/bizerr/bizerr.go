package bizerr

import (
	"fmt"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
)

// FieldError 表示单个请求字段的错误明细。
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// Error 业务错误，承载 ApiCode、可选自定义提示文案、字段明细与内部原始错误。
// Cause 仅用于服务端日志与 errors.Is/errors.As 判断，不会直接暴露给客户端。
type Error struct {
	Code    apicode.ApiCode
	Message string
	Errors  []FieldError
	Cause   error
}

// Error 实现标准 error 接口。
func (e *Error) Error() string {
	msg := e.DisplayMessage()
	if e.Cause != nil {
		return fmt.Sprintf("%s: %s: %v", e.Code.Code, msg, e.Cause)
	}
	return fmt.Sprintf("%s: %s", e.Code.Code, msg)
}

// Unwrap 支持标准库 errors.Is 与 errors.As 解包底层错误。
func (e *Error) Unwrap() error {
	return e.Cause
}

// DisplayMessage 返回对外展示文案，优先使用自定义 Message，否则回退到 ApiCode 默认文案。
func (e *Error) DisplayMessage() string {
	if e.Message != "" {
		return e.Message
	}
	return e.Code.Message
}

// New 使用指定业务码及默认文案创建业务错误。
func New(code apicode.ApiCode) *Error {
	return &Error{Code: code}
}

// NewWithMessage 使用指定业务码及自定义对外文案创建业务错误。
func NewWithMessage(code apicode.ApiCode, message string) *Error {
	return &Error{
		Code:    code,
		Message: message,
	}
}

// NewWithErrors 创建携带字段级错误明细的业务错误。
func NewWithErrors(code apicode.ApiCode, errs ...FieldError) *Error {
	return &Error{
		Code:   code,
		Errors: errs,
	}
}

// Wrap 包装底层错误并绑定业务码。
func Wrap(code apicode.ApiCode, cause error) *Error {
	return &Error{
		Code:  code,
		Cause: cause,
	}
}

// WrapWithMessage 包装底层错误、绑定业务码并自定义对外文案。
func WrapWithMessage(code apicode.ApiCode, message string, cause error) *Error {
	return &Error{
		Code:    code,
		Message: message,
		Cause:   cause,
	}
}
