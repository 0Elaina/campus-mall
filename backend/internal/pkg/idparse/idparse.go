package idparse

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/0Elaina/campus-mall/backend/internal/pkg/apicode"
	"github.com/0Elaina/campus-mall/backend/internal/pkg/bizerr"
)

// Parse 将字符串形式的标识解析为正整数 int64，非法时返回 400 业务错误。
func Parse(raw string) (int64, error) {
	id, err := strconv.ParseInt(strings.TrimSpace(raw), 10, 64)
	if err != nil || id <= 0 {
		return 0, bizerr.NewWithMessage(apicode.BAD_REQUEST, "无效的 ID")
	}
	return id, nil
}

// ParseSlice 批量解析正整数 ID 列表并保序去重；maxCount > 0 时限制单次最大数量。
func ParseSlice(raw []string, maxCount int) ([]int64, error) {
	if len(raw) == 0 {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, "ID 列表不能为空")
	}
	if maxCount > 0 && len(raw) > maxCount {
		return nil, bizerr.NewWithMessage(apicode.BAD_REQUEST, fmt.Sprintf("单次最多处理 %d 条记录", maxCount))
	}

	seen := make(map[int64]struct{}, len(raw))
	ids := make([]int64, 0, len(raw))
	for _, item := range raw {
		id, err := Parse(item)
		if err != nil {
			return nil, err
		}
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		ids = append(ids, id)
	}
	return ids, nil
}
