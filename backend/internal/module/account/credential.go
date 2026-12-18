package account

import (
	"fmt"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

const (
	UsernameMinLen = 4
	UsernameMaxLen = 32
	PasswordMinLen = 6
	PasswordMaxLen = 64
	NicknameMaxLen = 32
)

// ValidateCredential 校验用户名或密码的长度与字符集，仅允许英文字母、数字及常见可见 ASCII 符号。
func ValidateCredential(field, value string, minLen, maxLen int) error {
	if len(value) < minLen || len(value) > maxLen {
		return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
			Field:   field,
			Message: fmt.Sprintf("长度必须在 %d 到 %d 个字符之间", minLen, maxLen),
		})
	}
	for i := 0; i < len(value); i++ {
		c := value[i]
		if c < 0x21 || c > 0x7e {
			return bizerr.NewWithErrors(apicode.VALIDATION_ERROR, bizerr.FieldError{
				Field:   field,
				Message: "仅允许英文字母、数字及常见符号",
			})
		}
	}
	return nil
}
