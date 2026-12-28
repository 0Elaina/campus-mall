# Campus Mall 上下文

## 项目简介

Campus Mall 是一个轻量级校园超市系统，通过与人民币 1:1 对应的模拟代币完成完整交易流程。项目采用单仓 Monorepo 组织，已完成 Go 后端与 Web 双端（C 端商城 + B 端管理后台）10 个业务模块落地，后续可在同一仓库内扩展桌面端与移动端客户端。

## 技术栈（已确认）

- **后端**：Go + Gin + SQLite
- **SQLite 驱动与连接**：纯 Go 驱动（`glebarez/sqlite` + `modernc.org/sqlite`）、WAL 模式、强制外键、`busy_timeout`、单一连接池（`SetMaxOpenConns(1)`）
- **数据访问与迁移**：GORM + `goose` 显式版本化 SQL 迁移（不依赖 `AutoMigrate`）
- **配置 / 日志 / 校验 / UUID / OAuth**：Viper + `log/slog`（配 `lumberjack.v2` 滚动日志）+ Gin 内置 Validator + `google/uuid`（UUIDv7）+ `golang.org/x/oauth2`（C 端 GitHub / Google OAuth）
- **API 文档**：`swaggo/swag`（克制书写必要注解）+ 落地后归档 `docs/04-api-design/`
- **架构与基础设施**：按业务域纵向拆模块（`internal/module/<模块名>/`，单模块单包并按职责拆小文件，模块内维持 `handler → service → repo/model` 分工与手动依赖注入）；零外部中间件依赖；本地磁盘文件存储
- **前端与多端**：`frontend/` 内采用 `pnpm` workspace Monorepo（`apps/web` C 端商城、`apps/admin` B 端后台、`packages/shared` `@campus-mall/shared` 跨端底座包、`packages/ui` `@campus-mall/ui` 官方 shadcn/ui 共享组件与主题包；根目录仅保留 `backend/`、`frontend/`、`docs/` 等顶层目录），已确认栈为 **React 19 + TypeScript 6 + Vite 8 + React Router 8 + TanStack Query 5 / Table 9 + Zustand 5 + Zod 4 + React Hook Form 7 + axios（AI SSE 用原生 `fetch`）+ Tailwind CSS v4 + shadcn/ui（`radix-ui` + `cn`）+ `lucide-react` + `sonner` + `framer-motion` + Recharts 3 + `react-markdown`/`remark-gfm` + `dayjs`**；桌面端与移动端后续扩展。

## 文档索引

- [项目概览与技术选型](docs/01-project-overview.md)：项目定位、单仓多端形态、后端技术栈、模拟代币底层约定与跨端 API 契约
- [功能需求清单](docs/02-feature-requirements.md)：已确认落地的 C/B 端各业务模块功能边界与核心规则
- [数据库与建表通用约定](docs/03-database-design/00-conventions.md)：SQLite 建表、主键、时间、枚举与索引通用约定
- [认证模块数据库设计](docs/03-database-design/01-auth.md)：`user_accounts` 与 `auth_sessions` 表结构、索引与 DDL
- [商品目录模块数据库设计](docs/03-database-design/02-catalog.md)：`categories` 与 `products` 表结构、索引与 DDL
- [钱包模块数据库设计](docs/03-database-design/03-wallet.md)：`wallets` 与 `wallet_transactions` 表结构、部分唯一索引与 DDL
- [购物车模块数据库设计](docs/03-database-design/04-cart.md)：`cart_items` 表结构、唯一约束与 DDL
- [收货地址模块数据库设计](docs/03-database-design/05-address.md)：`user_addresses` 表结构、部分唯一索引与 DDL
- [订单模块数据库设计](docs/03-database-design/06-order.md)：`orders` 与 `order_items` 表结构、部分唯一索引与 DDL
- [店铺模块数据库设计](docs/03-database-design/07-store.md)：`store_settings` 单行表结构、约束与默认种子 DDL
- [全局业务码与统一响应](docs/04-api-design/00-error-codes.md)：统一响应结构与已落地的公共及模块业务码清单
- [认证模块 API 设计](docs/04-api-design/01-auth-api.md)：C/B 端注册、登录、刷新、登出与当前账号查询接口契约
- [账号模块 API 设计](docs/04-api-design/02-account-api.md)：个人资料、头像上传、改密及 B 端 C 端账号管控接口契约
- [商品目录模块 API 设计](docs/04-api-design/03-catalog-api.md)：C 端货架浏览与 B 端分类/商品/封面/库存/批量上下架接口契约
- [钱包模块 API 设计](docs/04-api-design/04-wallet-api.md)：C 端钱包/充值/流水与 B 端钱包审计/人工调账接口契约
- [购物车模块 API 设计](docs/04-api-design/05-cart-api.md)：C 端购物车查询、加购、改量、批量勾选与移除接口契约
- [收货地址模块 API 设计](docs/04-api-design/06-address-api.md)：C 端校园收货地址簿增删改查与默认地址设置接口契约
- [订单模块 API 设计](docs/04-api-design/07-order-api.md)：C 端下单/代币支付/确认/取消与 B 端查询/批量完成/取消退款接口契约
- [经营统计模块 API 设计](docs/04-api-design/08-stats-api.md)：B 端经营概览、近 N 天趋势与热销商品排行只读聚合接口契约
- [店铺模块 API 设计](docs/04-api-design/09-store-api.md)：公开查询与 B 端维护店铺基础信息、营业状态与置顶公告接口契约
- [AI 模块 API 设计](docs/04-api-design/10-ai-api.md)：C 端智能导购与 B 端只读经营问答 SSE 流式接口契约
- [工程与协作指南](docs/05-engineering-guide.md)：Git 分支/提交/合入规范、`.gitignore` 分层职责与 Swagger 书写约定
- [AI 模块设计](docs/06-ai-design.md)：OpenAI 兼容流式流程、Prompt 约束、双端只读工具集与防幻觉机制

## 长期约定

- **轻量克制**：选型 SQLite，明确为单机轻量、简单、完整可演示（不上公网）的小项目；不做读写分离，不引入 Redis/MQ、限流组件、第三方分页库或过度抽象。
- **模拟代币底线**：金额以整数“分”（`int64` / `INTEGER`，`100` = ¥1.00 = 1.00 代币）存储与传输；资金变更单事务原子更新（条件扣减 + 不可变流水），扣款写接口使用幂等键防重。
- **跨端鉴权与用户体系**：仅 C 端与 B 端两端（无 `superadmin`、不做三端）；`AccountType` 为 `USER` / `ADMIN`，`Role` 为所属端互斥单角色（初始 `USER` / `ADMIN`，保留同端扩展性）。双 JWT（`token_type` 区分 `access`/`refresh`，Access 过期返 `401 TOKEN_EXPIRED`，`auth_sessions` 仅存 Refresh JWT 的 `jti` 并支持原地原子轮换），全端统一 `Authorization: Bearer`，密码哈希用 `bcrypt`。仅 C 端支持 GitHub / Google OAuth（后端授权码 + PKCE、不保存第三方令牌）；回调只解析外部身份并签发一次性待确认凭证，Web 校验发起标签页 state 后才兑换登录或携带当前 C 端会话确认绑定，本地建档、绑定与会话签发延后到确认阶段并在事务内按回调时身份绑定 ID 复查同一绑定记录与账号状态未变化。第三方身份仅显式绑定、不按邮箱合并，首次未绑定身份在兑换登录时自动创建无本地密码的纯 OAuth C 端账号；账号 VO 以 `auth_methods` 表达已绑定登录方式，当前可用性按本地密码与已启用提供方的绑定计算，纯 OAuth 账号不支持改密或后台重置密码，解绑必须保留至少一种当前可用登录方式，停用绑定仅允许清理。
- **主键与响应 VO**：数据库主键采用 `int64` 自增整数；响应体 VO 中显式将 `id` 类字段转为 `string` 返回，可通过 `Of(实体)` 工厂方法转换。
- **运行时文案**：对外提示、启动/配置报错、内部错误与 `slog` 日志消息统一使用中文与半角符号（`slog` 字段 key 保留英文标识符）。
- **文档边界**：文档只记录长期稳定的已确认事实，不写文件树，不提前编写未落地的业务、表结构或接口文档。
- **Git 与 Ignore**：`main` 保留纯净后端底座（供开发者自行手写前端练习）；`dev` 为 AI 迭代完整全栈项目的独立长期分支，所有迭代均从 `dev` 切短分支并 Squash Merge 回 `dev`（不合回 `main`）；Conventional Commits 中文摘要；根目录 `.gitignore` 仅管公共项与 AI 规则文件（忽略 `AGENTS.md`），`backend/`、`frontend/` 与各子项目目录各自维护 `.gitignore`。
- **Web 视觉美学**：晴空棱镜（Sky Prism Glass）单一浅色主题（冷雾珠光画布 + 轻量径向环境光晕与光学点阵 + 分层 Liquid Glass 高光描边浮层 + 天青钴蓝主色 `--primary` 与琥珀暖光强调 `--amber`；`Sora` 英文展示 + `Noto Sans SC` 中文正文 + `JetBrains Mono` 等宽数字，纯代码 SVG 光学几何主视觉，`framer-motion` 统一微回弹 spring 参数）；C 端商城（`frontend/apps/web`）采用悬浮胶囊顶栏与非对称 Bento 构图，B 端后台（`frontend/apps/admin`）同源异调采用悬浮圆角玻璃侧轨与高对比实面卡片，两者按 origin 隔离登录态并支持同浏览器双开演示；**全站统一以英文 `Campus Mall`（`BrandMark` + `BrandIcon`）作为唯一品牌与展示名称，不做中文品牌名，也不用 `store.name` 替代品牌标题**。
- **前端工程约定**：各应用统一按 `src/app/`（根装配、应用外壳与导航配置）、`src/pages/`（跨模块入口页与 404 页）、`src/router/`（路由表与守卫）、`src/lib/`（本端底座实例）与 `src/features/<业务域>/`（仅真实业务域，如 `auth/`、`account/`、`store/`，按需创建）分层；跨应用逻辑沉淀于 `frontend/packages/shared`（`@campus-mall/shared`，按 `auth/`、`http/`、`types/`、`utils/` 归类，源码导出），主题 Token、动效物理常量（`lib/motion.ts`）、品牌与共享业务展示组件（`BrandIcon`、`BrandMark`、`PrismScene`、`StoreStatusBadge`）及官方 `shadcn` CLI 生成的 UI 组件沉淀于 `frontend/packages/ui`（`@campus-mall/ui`，按 `styles/`、`lib/`、`components/` 归类，源码直出；暖琥珀语义强调使用 `--amber` / `--amber-soft` 以避免覆盖 shadcn 悬停态 `--accent`）。认证状态直接用 Zustand 原生 `persist`，请求层直接使用 `axios`（信封解包 + 同页单飞刷新 + 仅认证失效才清会话）+ TanStack Query 原生 API 与全局 `sonner` 错误提示（支持 `meta.silentError` 关闭）；私有查询 Key 以 `'private'` 作为首段，登出/切号时由业务层直接清理；接口 TS 类型按模块手写显式定义（因 `backend/docs/swagger.json` 为 Swagger 2.0）。
