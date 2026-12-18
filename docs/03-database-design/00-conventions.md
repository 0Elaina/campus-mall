# 数据库与建表通用约定

本文档仅记录本项目 SQLite 建表已落地的实际约定。

## 引擎与连接基线

- 数据库引擎：SQLite（纯 Go 驱动 `glebarez/sqlite` + `modernc.org/sqlite`）。
- 连接运行参数：`PRAGMA foreign_keys=ON`、`PRAGMA journal_mode=WAL`、`PRAGMA busy_timeout=5000`、`PRAGMA synchronous=NORMAL`；单一连接池（`SetMaxOpenConns(1)`）。
- 表结构演进：统一由 `backend/migrations/sql/` 下的 `goose` 版本化 SQL 脚本管理，不依赖 GORM `AutoMigrate`。

## 字段与类型约定

- **主键**：采用 `INTEGER PRIMARY KEY AUTOINCREMENT`（Go 侧对应 `int64`，对外 VO 显式转 `string`）。
- **时间字段**：统一使用 `DATETIME` 并以 UTC 存储（GORM `NowFunc` 固定为 UTC）。
- **枚举字段**：优先使用语义清晰的大写字符串（`TEXT`），无需额外数字映射表。
- **文件路径字段**：统一存储本地相对访问路径（例如 `/uploads/...`），默认空字符串 `''`。
- **索引命名**：普通索引统一使用 `idx_<表名>_<字段>`。
