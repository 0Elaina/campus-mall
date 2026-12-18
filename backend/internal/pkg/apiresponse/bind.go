package apiresponse

import (
	"encoding/json"
	"errors"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// BindJSON 绑定并校验 JSON 请求体；校验失败保留 ValidationErrors，其余格式/类型错误归类为 400 BAD_REQUEST。
func BindJSON(c *gin.Context, dst any) error {
	return normalizeBindError(c.ShouldBindJSON(dst))
}

// BindQuery 绑定并校验 URL 查询参数；将非校验类的类型转换错误（如非法整数）在绑定边界归类为 400 BAD_REQUEST。
func BindQuery(c *gin.Context, dst any) error {
	return normalizeBindError(c.ShouldBindQuery(dst))
}

func normalizeBindError(err error) error {
	if err == nil {
		return nil
	}

	var valErrs validator.ValidationErrors
	if errors.As(err, &valErrs) {
		return err
	}

	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) && typeErr.Field != "" {
		return bizerr.NewWithErrors(apicode.BAD_REQUEST, FieldError{
			Field:   typeErr.Field,
			Message: "字段类型不正确",
		})
	}

	return bizerr.Wrap(apicode.BAD_REQUEST, err)
}
