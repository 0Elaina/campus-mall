package router

import (
	"reflect"
	"strings"
	"sync"

	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

var registerValidatorOnce sync.Once

// registerValidatorTagNames 注册字段名解析器，使参数校验错误返回 json/form 标签名而非 Go 字段名。
func registerValidatorTagNames() {
	registerValidatorOnce.Do(func() {
		v, ok := binding.Validator.Engine().(*validator.Validate)
		if !ok {
			return
		}
		v.RegisterTagNameFunc(func(fld reflect.StructField) string {
			for _, tagKey := range []string{"json", "form"} {
				if name := parseTagFieldName(fld.Tag.Get(tagKey)); name != "" {
					return name
				}
			}
			return fld.Name
		})
	})
}

func parseTagFieldName(tag string) string {
	if tag == "" {
		return ""
	}
	name, _, _ := strings.Cut(tag, ",")
	if name == "-" {
		return ""
	}
	return name
}
