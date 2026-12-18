package apiresponse

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// FieldError 复用 bizerr.FieldError，避免在响应层重复定义。
type FieldError = bizerr.FieldError

// ApiResponse 统一 HTTP JSON 响应信封。
type ApiResponse struct {
	Code    string       `json:"code"`
	Message string       `json:"message"`
	Data    any          `json:"data,omitempty"`
	Errors  []FieldError `json:"errors,omitempty"`
}

// Success 使用默认成功业务码返回响应；无业务数据时传入 nil。
func Success(c *gin.Context, data any) {
	SuccessWithCode(c, apicode.SUCCESS, data)
}

// SuccessWithCode 使用指定成功业务码返回响应（例如 201 创建成功）。
func SuccessWithCode(c *gin.Context, code apicode.ApiCode, data any) {
	c.JSON(code.HTTPStatus, ApiResponse{
		Code:    code.Code,
		Message: code.Message,
		Data:    data,
	})
}

// ErrorWithCode 直接按指定业务码写出错误响应，适合中间件或无需构造 error 的场景。
func ErrorWithCode(c *gin.Context, code apicode.ApiCode) {
	c.JSON(code.HTTPStatus, ApiResponse{
		Code:    code.Code,
		Message: code.Message,
	})
}

// Error 统一将 error 转换为标准错误响应。
// 自动识别 *bizerr.Error、Gin validator 校验错误及 JSON 绑定错误；其余未知错误记录日志并返回 500。
func Error(c *gin.Context, err error) {
	if err == nil {
		return
	}

	var bizErr *bizerr.Error
	if errors.As(err, &bizErr) {
		if bizErr.Code.HTTPStatus >= http.StatusInternalServerError {
			slog.ErrorContext(c.Request.Context(), "内部业务异常",
				"method", c.Request.Method,
				"path", c.Request.URL.Path,
				"code", bizErr.Code.Code,
				"error", bizErr,
			)
		}
		c.JSON(bizErr.Code.HTTPStatus, ApiResponse{
			Code:    bizErr.Code.Code,
			Message: bizErr.DisplayMessage(),
			Errors:  bizErr.Errors,
		})
		return
	}

	var valErrs validator.ValidationErrors
	if errors.As(err, &valErrs) {
		c.JSON(apicode.VALIDATION_ERROR.HTTPStatus, ApiResponse{
			Code:    apicode.VALIDATION_ERROR.Code,
			Message: apicode.VALIDATION_ERROR.Message,
			Errors:  mapValidationErrors(valErrs),
		})
		return
	}

	if fieldErrs, ok := mapBindError(err); ok {
		c.JSON(apicode.BAD_REQUEST.HTTPStatus, ApiResponse{
			Code:    apicode.BAD_REQUEST.Code,
			Message: apicode.BAD_REQUEST.Message,
			Errors:  fieldErrs,
		})
		return
	}

	slog.ErrorContext(c.Request.Context(), "未处理的服务异常",
		"method", c.Request.Method,
		"path", c.Request.URL.Path,
		"error", err,
	)
	ErrorWithCode(c, apicode.INTERNAL_ERROR)
}

func mapBindError(err error) ([]FieldError, bool) {
	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		if typeErr.Field != "" {
			return []FieldError{{Field: typeErr.Field, Message: "字段类型不正确"}}, true
		}
		return nil, true
	}

	var syntaxErr *json.SyntaxError
	if errors.As(err, &syntaxErr) || errors.Is(err, io.EOF) || errors.Is(err, io.ErrUnexpectedEOF) {
		return nil, true
	}

	return nil, false
}
