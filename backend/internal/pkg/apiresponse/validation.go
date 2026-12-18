package apiresponse

import (
	"fmt"

	"github.com/go-playground/validator/v10"
)

func mapValidationErrors(valErrs validator.ValidationErrors) []FieldError {
	errs := make([]FieldError, 0, len(valErrs))
	for _, fe := range valErrs {
		errs = append(errs, FieldError{
			Field:   fe.Field(),
			Message: formatValidationMessage(fe),
		})
	}
	return errs
}

func formatValidationMessage(fe validator.FieldError) string {
	switch fe.Tag() {
	case "required":
		return "不能为空"
	case "min":
		return fmt.Sprintf("不能小于 %s", fe.Param())
	case "max":
		return fmt.Sprintf("不能大于 %s", fe.Param())
	case "len":
		return fmt.Sprintf("长度必须为 %s", fe.Param())
	case "gt":
		return fmt.Sprintf("必须大于 %s", fe.Param())
	case "gte":
		return fmt.Sprintf("必须大于或等于 %s", fe.Param())
	case "lt":
		return fmt.Sprintf("必须小于 %s", fe.Param())
	case "lte":
		return fmt.Sprintf("必须小于或等于 %s", fe.Param())
	case "email":
		return "邮箱格式不正确"
	case "oneof":
		return fmt.Sprintf("必须是以下取值之一: %s", fe.Param())
	default:
		return fmt.Sprintf("未通过 %s 校验", fe.Tag())
	}
}
