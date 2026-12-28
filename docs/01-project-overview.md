# 项目概览与技术选型

## 1. 项目定位与仓库形态

- **项目目标**：构建一个基于 SQLite 的单机轻量、简单、完整可演示（不面向公网上线）的校园超市系统，支持通过与人民币 1:1 对应的模拟代币完成真实交易链路。
- **演进路线**：先建设跨端中立的后端服务以及 Web C 端（`frontend/apps/web`）、Web B 端（`frontend/apps/admin`），再扩展桌面端与移动端。
- **仓库形态**：单仓 Monorepo，顶层拆为 `backend/`（Go 后端）与 `frontend/`（`pnpm` workspace 管理 `apps/*` 与 `packages/*`，共享 `@campus-mall/shared` 源码底座包），共享同一套 `docs/` 与 API 契约。

## 2. Web 前端技术选型（`frontend/`）

| 维度 | 选型 | 说明 |
| --- | --- | --- |
| 包管理与工作区 | `pnpm` workspace | `frontend/` 下统一维护 `pnpm-workspace.yaml`、`pnpm-lock.yaml`、`packages/shared`（`@campus-mall/shared`）与 `packages/ui`（`@campus-mall/ui`） |
| 框架与构建 | React 19 + TypeScript 6 + Vite 8 | C 端（`:5173`）与 B 端（`:5174`）独立应用构建，开发代理 `/api` 与 `/uploads` 至 `http://localhost:8080` |
| 路由 / 服务端状态 / 表格 | React Router 8 + TanStack Query 5 + TanStack Table 9 | 应用内按 `src/app/`、`src/router/`、`src/lib/` 与 `src/features/<业务域>/` 分层；表格与图表依赖仅装在 `apps/admin` |
| 客户端状态与表单校验 | Zustand 5 + React Hook Form 7 + Zod 4 | 单端认证状态工厂沉淀在 `packages/shared`，表单统一 Zod 校验 |
| HTTP 与 AI 流式 | `axios` + 原生 `fetch`（`ReadableStream`） | 常规 REST 走 `packages/shared` 的 `createHttpClient`（信封解包 + 同页单飞刷新 + 仅认证失效才清会话），AI SSE 流式走原生 `fetch` |
| 样式、组件与动效 | Tailwind CSS v4 + shadcn/ui（`radix-ui` + `cn`）+ `lucide-react` + `sonner` + `framer-motion` | 官方 `shadcn` CLI 组件、动效物理常量与「晴空棱镜（Sky Prism Glass）」浅色液态玻璃主题沉淀于 `packages/ui`（冷雾珠光画布 + 天青钴蓝主色 + `--amber` 暖光语义强调，`Sora` / `Noto Sans SC` / `JetBrains Mono` 非阻塞加载）；全局请求异常由 TanStack Query 统一通过 `sonner` 提示（`meta.silentError` 可按需关闭） |
| 图表 / 内容 / 日期 / 类型 | Recharts 3 + `react-markdown`（`remark-gfm`）+ `dayjs` | B 端经营图表与双端 AI Markdown 回复渲染（沉淀在 `packages/ui`）；因 `backend/docs/swagger.json` 为 Swagger 2.0，前端按模块手写显式 TS 类型 |

## 3. 后端技术选型

围绕 SQLite 单机轻量定位，后端以 Go 标准库与成熟主流组件为核心，不引入 Redis、消息队列等外部中间件：

| 维度 | 选型 | 说明 |
| --- | --- | --- |
| 语言与 Web 框架 | Go + Gin | 轻量高性能 HTTP 服务与路由中间件 |
| 数据库 | SQLite | 单机嵌入式关系型数据库 |
| 数据库驱动 | `glebarez/sqlite` + `modernc.org/sqlite` | 纯 Go 实现，免 CGO/GCC 依赖，利于 Windows 开发与跨平台构建 |
| SQLite 运行基线 | WAL 模式 + 强制外键 + `busy_timeout` + 单连接池（`SetMaxOpenConns(1)`） | 贴合 SQLite 轻量小项目定位，单一 `*gorm.DB` 串行写事务防 `SQLITE_BUSY`，不做读写分离 |
| 数据访问与分页 | GORM（原生 `Scopes` + 泛型分页） | 常规数据访问与分页不引入第三方分页库，账务核心走显式事务与原子条件更新 |
| 表结构迁移 | `goose` | 显式版本化 SQL 迁移（支持嵌入二进制与 CLI），不依赖 GORM `AutoMigrate` |
| 配置管理 | Viper | 统一加载配置文件与环境变量 |
| 日志 | Go 标准库 `log/slog` + `lumberjack.v2` | 结构化日志 + 单文件轻量滚动切分（默认 5MB / 最多 3 份归档 / 7 天 / 压缩） |
| 参数校验 | Gin 内置 Validator | 统一入口校验请求参数 |
| 架构与依赖注入 | 模块化单体（`internal/module/<模块名>/` + 模块内 `handler → service → repo/model` 分文件）+ 手动依赖注入 | 按业务域纵向聚拢，单模块单包按职责拆小文件（控制文件体量），跨模块保持单向依赖，不引入自动 DI 框架 |
| 标识与唯一号 | `github.com/google/uuid`（UUIDv7） | 时间有序，适用于幂等键、流水号或业务标识 |
| 第三方登录 | `golang.org/x/oauth2` | C 端 GitHub / Google OAuth 授权码 + PKCE、授权地址生成与授权码交换，不手写协议流程 |
| 后台任务与轻量缓存 | 进程内轻量实现 + 数据库持久化状态 | 不引入 Redis/MQ 等外部中间件，不做限流组件，单进程开箱即跑 |
| 文件与图片存储 | 纯本地磁盘存储（`gabriel-vasile/mimetype` 魔数校验） | 按 `<category>/<YYYY>/<MM>/<uuidv7>.<ext>` 落盘并挂 `/uploads` 静态路由，库内与接口统一存相对路径；按 `Rule` 扩展支持图片、PDF、文档、音频等格式 |

## 4. 用户体系与跨端会话

### 两端用户体系共识

- **仅两端边界**：系统只区分 C 端与 B 端两端，不引入 `superadmin`，不做三端架构。
- **权限模型**：采用 `account_type + role`，`role` 为所属 `account_type` 下的互斥单角色。
- **枚举与演进**：`AccountType` 为 `USER`（C 端）/ `ADMIN`（B 端），初始 `Role` 分别为 `USER` / `ADMIN`，后续可在同端映射中平滑追加新互斥角色。

### 认证与跨端会话

为使 Web、桌面端与移动端保持一致的接入方式，采用统一的无 Cookie 跨端鉴权方案：

- **双 Token 机制**：短效 JWT Access Token（HS256，`token_type=access`，过期返回 `401 TOKEN_EXPIRED` 供多端触发无感刷新）用于常规鉴权；Refresh Token 同样签发带 UUIDv7 `jti` 的 HS256 JWT（`token_type=refresh`），`auth_sessions` 仅持久化 `jti`（`refresh_token_id`），支持原地原子轮换与主动吊销。
- **传递方式**：全端统一通过 `Authorization: Bearer <token>` 请求头携带。
- **密码哈希**：使用 `bcrypt` 存储用户密码摘要。
- **C 端第三方登录**：仅 C 端（`USER`）支持 GitHub / Google OAuth，B 端保持密码登录。后端采用 Authorization Code + PKCE，回调只解析外部身份并签发短期一次性待确认凭证，Web 校验发起标签页 state 后才兑换登录或携带当前会话确认绑定，本地建档、绑定与会话签发均延后到确认阶段；仍签发现有一致的双 JWT，第三方访问令牌不落库、不返回浏览器。第三方身份按 `(provider, provider_user_id)` 显式绑定，不按邮箱自动合并；首次未绑定身份在兑换登录时自动创建无本地密码的纯 OAuth C 端账号。账号 VO 以 `auth_methods` 表达已绑定登录方式（`password` / `github` / `google`），当前可用性按本地密码与已启用提供方的绑定计算。

## 5. 模拟代币（1:1 RMB）底层技术约定

- **金额精度**：数据库与接口层均使用整数“分”表示（SQLite `INTEGER`、Go `int64`），`100` 对应 ¥1.00 及 1.00 代币，杜绝浮点精度误差。
- **事务一致性**：所有余额变动在单个数据库事务内原子完成，采用条件扣减防止余额透支，并同步写入不可变账务流水记录。
- **防重扣款**：涉及扣款/资金变动的写接口通过请求幂等键防止重复提交导致的重复扣款。

## 6. 跨端 API 通用契约

- **风格与版本**：RESTful JSON，接口路径统一以 `/api/v1` 为前缀。
- **响应格式**：统一返回包含 `code`、`message`、`data`、`errors`（元素为 `{field, message}`）的 JSON 信封结构；`data` 与 `errors` 为空时省略。
- **标识与 VO 约定**：库内主键与后端内部标识采用 `int64`；响应体 VO 中显式将 `id` 类字段转为 `string` 返回，推荐提供 `Of(实体)` 工厂方法完成转换。
- **时间格式**：接口时间字段统一采用 RFC3339（ISO-8601）格式。
- **跨域策略**：CORS 按配置白名单放行。
- **接口文档**：后端引入 `swaggo/swag` 生成 Swagger/OpenAPI 文档以便多端联调与类型参考；接口实现确认后同步归档至 `docs/04-api-design/`。
