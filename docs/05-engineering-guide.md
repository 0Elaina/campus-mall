# 工程与协作指南

> 本文档记录已确认的工程、启动与协作约定；随着新模块落地持续补充。

## 1. 本地基础环境、配置来源与启动

- Go 工具链（当前开发环境为 `Go 1.27.4`）
- Git（当前开发环境为 `Git 2.53.0`）
- 后端无需安装 GCC/CGO，也无需启动 Redis、MySQL 等外部中间件
- **后端配置加载顺序**（优先级由低到高）：
  1. `backend/configs/config.yaml`（仓库内默认本地演示配置，默认监听 `:8080`、SQLite 路径 `data/campus-mall.db`、单滚动日志文件 `logs/app.log`；`auth.secret` 与 `seed.password` 留空，不入库）
  2. `backend/configs/config.local.yaml`（本地私密/个性化覆盖，已被 `backend/.gitignore` 忽略，用于存放至少 32 字节的 `auth.secret` 及初始引导账号 `seed` 配置等敏感项）
  3. 环境变量覆盖（前缀 `CAMPUS_MALL_`，层级以 `_` 连接，如 `CAMPUS_MALL_SERVER_ADDR`、`CAMPUS_MALL_AUTH_SECRET`、`CAMPUS_MALL_SEED_PASSWORD`、`CAMPUS_MALL_AI_API_KEY`、`CAMPUS_MALL_OAUTH_GITHUB_CLIENT_ID`、`CAMPUS_MALL_OAUTH_GITHUB_CLIENT_SECRET`、`CAMPUS_MALL_LOG_LEVEL`）
- **本地启动后端**：
  ```powershell
  cd backend
  go run ./cmd/server
  ```
  - 可通过 `-config <path>` 指定配置文件路径（默认 `configs/config.yaml`）。
  - 启动后可访问 `GET http://localhost:8080/api/v1/health` 校验服务与 SQLite 连通性。
- **C 端 GitHub / Google 第三方登录（默认关闭）**：
  - 配置位于 `oauth`：`web_base_url`（Web 回跳基址，默认 `http://localhost:5173`）、`callback_base_url`（后端对外回调基址，默认 `http://localhost:8080`）、`state_ttl`（默认 `10m`）、`exchange_ttl`（默认 `60s`）以及 `github` / `google` 的 `enabled`、`client_id`、`client_secret`。两个提供方独立启停；启用时客户端凭据必填，只放 `config.local.yaml` 或环境变量，不入库不入仓库。
  - 在 GitHub 开发者设置创建 OAuth App，在 Redirect URIs 中填 `http://localhost:8080/api/v1/auth/oauth/github/callback`（旧版界面称 Authorization callback URL）；在 Google Cloud Console 创建 OAuth 客户端（Web 应用），Authorized redirect URI 填 `http://localhost:8080/api/v1/auth/oauth/google/callback`。生产或不同域名、端口部署时，将两个基址改为实际对外地址，并在平台登记对应回调地址。
  - GitHub 仅申请 `read:user`，Google 仅申请 `openid profile`，均不申请邮箱权限；Google OAuth 同意屏幕处于测试状态时需把测试账号加入测试用户。前端登录注册入口只展示后端已启用的提供方，未配置凭据时不影响密码登录。
- **灌入本地演示数据（幂等，独立于服务启动）**：
  ```powershell
  cd backend
  go run ./cmd/seed
  # 清空当前数据库全部业务数据及 C 端账号(含自行创建的数据, 保留 B 端管理账号与会话)后重灌; 仅非 release 模式允许
  go run ./cmd/seed -reset
  ```
  - 默认生成 6 个分类、24 件商品（含低库存与下架示例，封面自动生成至 `uploads/products/seed/`）、2 个 C 端演示账号（`demo_student` / `demo_lily`，密码均为 `Demo@123456`）、宿舍地址、充值流水及跨近 7 天四态订单（含 1 笔昨日支付、今日全额退款示例）。
  - 可通过 `-config <path>` 指定配置文件路径。

- **本地启动 Web 前端（`frontend/apps/web` 与 `frontend/apps/admin`）**：
  - 开发环境要求 Node.js（当前为 `v24.13.0`）与 `pnpm`（当前为 `11.9.0`）；在 `frontend/` 目录分别执行 `pnpm dev:web`（C 端 `http://localhost:5173`）与 `pnpm dev:admin`（B 端 `http://localhost:5174`），两者均自动代理 `/api` 与 `/uploads` 至 `http://localhost:8080`。
  - 常用工作区脚本：`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pnpm preview:web`、`pnpm preview:admin`。
  - 已知工具链说明：`backend/docs/swagger.json` 为 Swagger 2.0，前端按模块手写显式 TS 类型，不再保留未使用的 `openapi-typescript` 依赖。

## 2. Git 协作规范

### 分支模型

采用双长期分支模型：

- `main`：保留纯净完整的后端底座（供开发者后续自行手写前端练习），不合入 AI 生成的前端代码。
- `dev`：AI 迭代完整全栈项目（后端 + Web + 后续端）的独立长期分支。
- 所有开发、修复、文档与工程改动均从对应目标长期分支（前端与全栈迭代基于 `dev`）切出短期工作分支：
  - `feat/<简短主题>`：新功能开发
  - `fix/<简短主题>`：缺陷修复
  - `docs/<简短主题>`：文档变更
  - `chore/<简短主题>`：工程配置、依赖或工具调整

### 提交信息规范

采用 Conventional Commits 单行格式，使用中文摘要：

```text
<type>(<scope>): <简短中文摘要>
```

- 常用 `type`：`feat`、`fix`、`docs`、`refactor`、`chore`、`test`
- `scope` 按实际改动范围可选填写（如 `backend`、`web`、`docs`、`db`）

### 合入策略与操作边界

- **合入方式**：短期分支验收完成后，合入 `main` 默认采用 **Squash Merge**，保持主干提交历史简洁清晰。
- **小步提交**：分支开发期间按单一内聚逻辑单元小步多次提交，控制单次提交体量。
- **执行边界**：Agent 仅在当前工作分支执行按路径指定的本地 `git add <paths>` 与 `git commit`；初始化仓库、切分支、推送远程、合并分支、删除分支及改写历史操作由开发者本人执行。

## 3. `.gitignore` 分层规则

遵循「根目录管公共、各子项目自管其私有」原则：

- **根目录 `.gitignore`**：仅忽略操作系统临时文件、IDE/编辑器配置与 AI Agent 规则文件（如 `AGENTS.md`、`CLAUDE.md`、`.agents/` 等）。`CONTEXT.md` 属于项目文档，正常纳入 Git 跟踪。
- **前端工作区 `.gitignore`**：`frontend/.gitignore` 忽略工作区公共 `node_modules/`，各客户端目录内独立维护自身忽略规则。
- **后端目录 `.gitignore`**：后端初始化时在后端目录内独立维护，管理 Go 构建产物、本地 `.env` 或敏感配置、SQLite 数据库及 WAL 临时文件（`*.db`、`*.db-wal`、`*.db-shm`）、本地上传文件目录及运行日志等。
- **各客户端目录 `.gitignore`**：后续新增 Web、桌面端、移动端目录时，各自在其目录内独立维护忽略规则，不写回根目录 `.gitignore`。

## 4. CI 与文档边界约定

- **后端 CI**：`.github/workflows/backend-ci.yml` 在 `main`、`dev` 分支的 `push` / `pull_request`（涉及 `backend/**` 或工作流本身）及手动触发时运行，基于 `ubuntu-latest`、`CGO_ENABLED=0` 自动对齐 `backend/go.mod` 中的 Go 版本，依次执行 `gofmt` 检查、`go vet ./...`、`go test ./...` 与 `go build ./...`。
- **前端 CI**：`.github/workflows/web-ci.yml` 在 `dev` 分支的 `push` / `pull_request`（涉及 `frontend/**` 或工作流本身）及手动触发时运行，基于 `ubuntu-latest`、Node 24 与 `frontend/package.json` 的 `packageManager` 指定的 `pnpm`，在 `frontend/` 目录依次执行 `pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm lint` 与 `pnpm build`（覆盖 `packages/shared`、`packages/ui`、`apps/web` 与 `apps/admin`）。
- **Swagger 适度原则**：使用 `swaggo/swag` 时仅保留必要注解（简要摘要、路由、核心参数/请求体与响应引用），严禁为简单接口堆砌冗长样板注解。
- **Swagger 产物与访问**：非 `release` 模式下启动后端后访问 `http://localhost:8080/swagger/index.html`（OpenAPI JSON 位于 `backend/docs/swagger.json` 并随仓库入库）；新增或调整接口后在 `backend/` 执行 `swag init -g main.go -d cmd/server,internal -o docs --parseInternal --parseDependency --parseDepth 2` 刷新生成产物并执行 `gofmt -w docs`。
- **文档不与代码抢职责**：长期文档只沉淀架构、选型、约定与已落地的契约事实，不手写目录文件树，不提前编写未实现模块的占位结构。
