# Campus Mall

轻量级校园超市全栈系统，使用与人民币 1:1 对应的整数“分”模拟代币完成完整交易闭环。单仓 Monorepo 组织，包含 Go 后端（`backend/`）与 `pnpm` workspace Web 双端前端（`frontend/`）。

## 业务模块

- **auth / account**：C/B 双端隔离认证（双 JWT + `jti` 会话轮换）、个人资料与头像上传、B 端 C 端账号管控
- **catalog / store**：单级分类与单规格标品、批量上下架、原子库存增减、低库存筛选、店铺营业态与公告
- **cart / address**：实时状态联查购物车、批量勾选/移除、校园楼栋宿舍地址簿与默认地址互斥
- **wallet / order**：幂等充值与人工调账、不可变账务流水、两段式下单预扣库存、代币支付、取消退款与定时关单
- **stats**：B 端只读经营概览、UTC+8 自然日趋势图与显式口径热销商品排行
- **ai**：OpenAI 兼容 SSE 流式对话（C 端智能导购 + 真实推荐商品卡片，B 端只读经营问答）

## 技术栈

- **后端（`backend/`）**：Go + Gin + SQLite（纯 Go `glebarez/sqlite` + WAL + 单连接池）+ GORM + `goose` + Viper + `log/slog`（`lumberjack.v2`）+ `swaggo/swag` + `go-openai`
- **前端（`frontend/`）**：React 19 + TypeScript 6 + Vite 8 + React Router 8 + TanStack Query 5 / Table 9 + Zustand 5 + Zod 4 + React Hook Form 7 + `axios`（AI SSE 用原生 `fetch`）+ Tailwind CSS v4 + shadcn/ui + Recharts 3 + `react-markdown`（`remark-gfm`）+ `framer-motion`

## 本地启动

### 1. 后端与演示数据（`http://localhost:8080`）

首次启动前，在 `backend/configs/config.local.yaml`（已被 Git 忽略）配置至少 32 字节的 `auth.secret` 与初始管理员 `seed` 信息（或使用 `CAMPUS_MALL_AUTH_SECRET` / `CAMPUS_MALL_SEED_PASSWORD` 环境变量）。

```powershell
cd backend
go run ./cmd/seed      # 可选：幂等灌入分类、商品、演示账号与历史订单
go run ./cmd/server    # 启动 API 服务
```

- 健康检查：`http://localhost:8080/api/v1/health`
- Swagger（非 release 模式）：`http://localhost:8080/swagger/index.html`
- C 端演示账号：`demo_student` / `demo_lily`，密码均为 `Demo@123456`
- AI 助手默认关闭（`ai.enabled: false`）；如需启用，在 `config.local.yaml` 配置 `ai.enabled: true`、`ai.base_url`、`ai.model` 并经 `CAMPUS_MALL_AI_API_KEY` 注入密钥。

### 2. Web 双端前端

```powershell
cd frontend
pnpm install
pnpm dev:web     # C 端商城：http://localhost:5173
pnpm dev:admin   # B 端后台：http://localhost:5174
```

常用校验命令（在 `frontend/` 下执行）：

```powershell
pnpm typecheck
pnpm lint
pnpm build
```

## 分支与文档

- `main`：纯净后端底座（供手写前端练习）
- `dev`：完整全栈项目长期分支（Web 与后续多端均基于 `dev` 迭代）
- 详细架构、数据库与接口契约见 [CONTEXT.md](CONTEXT.md) 与 `docs/` 目录。
