package database

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"gorm.io/gorm"
	gormlogger "gorm.io/gorm/logger"
)

const slowQueryThreshold = 200 * time.Millisecond

var _ gorm.ParamsFilter = (*slogGormLogger)(nil)

type slogGormLogger struct {
	logSQL        bool
	slowThreshold time.Duration
}

func newSlogGormLogger(logSQL bool) gormlogger.Interface {
	return &slogGormLogger{
		logSQL:        logSQL,
		slowThreshold: slowQueryThreshold,
	}
}

// ParamsFilter 保留 SQL 参数占位符，防止密码哈希、令牌摘要等敏感实参写入日志。
func (l *slogGormLogger) ParamsFilter(_ context.Context, sql string, _ ...any) (string, []any) {
	return sql, nil
}

func (l *slogGormLogger) LogMode(level gormlogger.LogLevel) gormlogger.Interface {
	cp := *l
	cp.logSQL = level >= gormlogger.Info
	return &cp
}

func (l *slogGormLogger) Info(ctx context.Context, msg string, data ...any) {
	if l.logSQL {
		slog.InfoContext(ctx, fmt.Sprintf(msg, data...), "component", "gorm")
	}
}

func (l *slogGormLogger) Warn(ctx context.Context, msg string, data ...any) {
	slog.WarnContext(ctx, fmt.Sprintf(msg, data...), "component", "gorm")
}

func (l *slogGormLogger) Error(ctx context.Context, msg string, data ...any) {
	slog.ErrorContext(ctx, fmt.Sprintf(msg, data...), "component", "gorm")
}

func (l *slogGormLogger) Trace(ctx context.Context, begin time.Time, fc func() (string, int64), err error) {
	elapsed := time.Since(begin)

	switch {
	case err != nil && !errors.Is(err, gorm.ErrRecordNotFound):
		sqlText, rows := fc()
		slog.ErrorContext(ctx, "数据库查询异常",
			"elapsed_ms", elapsed.Milliseconds(),
			"rows", rows,
			"sql", sqlText,
			"error", err,
		)
	case l.slowThreshold > 0 && elapsed > l.slowThreshold:
		sqlText, rows := fc()
		slog.WarnContext(ctx, "数据库慢查询",
			"elapsed_ms", elapsed.Milliseconds(),
			"rows", rows,
			"sql", sqlText,
		)
	case l.logSQL:
		sqlText, rows := fc()
		slog.DebugContext(ctx, "数据库查询",
			"elapsed_ms", elapsed.Milliseconds(),
			"rows", rows,
			"sql", sqlText,
		)
	}
}
