package migrations

import "embed"

// FS 嵌入 migrations/sql 目录下的 SQL 迁移脚本，供启动时 goose 自动执行。
//
//go:embed all:sql
var FS embed.FS
