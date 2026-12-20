# Campus Mall

轻量级校园超市全栈系统，使用与人民币 1:1 对应的整数「分」模拟代币完成完整交易闭环。

![Go](https://img.shields.io/badge/Go-Gin-00ADD8?logo=go&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL%20%2B%20goose-003B57?logo=sqlite&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2EAD33?logo=playwright&logoColor=white)

## 架构总览

```mermaid
flowchart LR
  Web["Web C 端 (:5173)"] --> API["Go + Gin API (:8080)"]
  Admin["Web B 端 (:5174)"] --> API
  Web -.-> Shared["@campus-mall/shared & ui"]
  Admin -.-> Shared
  API --> DB[("SQLite (WAL)")]
  API --> FS["本地文件存储 (/uploads)"]
  API -.->|"可选 SSE"| LLM["OpenAI 兼容接口"]
```

## 核心模块

| 业务域 | C 端商城 | B 端后台 |
| --- | --- | --- |
| 认证 / 账号 | 注册、双 JWT 无感刷新、资料/头像/改密 | 独立登录、C 端账号查询/批量启停/重置密码 |
| 商品 / 店铺 | 货架浏览、分类搜索排序、营业公告 | 分类/商品 CRUD、封面上传、原子调库存、低库存筛选、营业时间设置 |
| 购物 / 地址 | 实时状态购物车、批量勾选移除、宿舍地址簿 | — |
| 钱包 / 订单 | 幂等充值、两段式下单（自提/配送）、支付/取消/确认 | 流水审计、人工幂等调账、批量完成、取消退款 |
| 统计 / AI | AI 智能导购（SSE + 真实商品卡片加购） | UTC+8 经营看板（趋势/热销）、只读经营问答（SSE） |

## 快速启动

**1. 首次准备与本地密钥**

在 `backend/configs/config.local.yaml`（已被 Git 忽略）配置至少 32 字节的 `auth.secret` 与初始管理员 `seed` 账号（或使用 `CAMPUS_MALL_AUTH_SECRET`、`CAMPUS_MALL_SEED_PASSWORD` 环境变量）：

```powershell
# 在仓库根目录执行
cd backend
go run ./cmd/seed   # 可选：幂等灌入演示数据
cd ../frontend
pnpm install        # 首次安装前端依赖
cd ..
```

**2. 一键启动前后端**

```powershell
# Windows PowerShell
.\scripts\dev.ps1

# macOS / Linux
./scripts/dev.sh
```

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| Go API | `http://localhost:8080` | 健康检查 `/api/v1/health` · Swagger `/swagger/index.html` |
| C 端商城 | `http://localhost:5173` | 演示账号 `demo_student` / `demo_lily`（密码 `Demo@123456`） |
| B 端后台 | `http://localhost:5174` | 使用 `config.local.yaml` 中的 `seed` 管理员账号登录 |

> **AI 助手默认关闭**：如需启用，在 `config.local.yaml` 配置 `ai.enabled: true`、`ai.base_url`、`ai.model` 并通过 `CAMPUS_MALL_AI_API_KEY` 注入密钥。

## 校验与测试

```powershell
cd frontend
pnpm typecheck
pnpm lint
pnpm build

# 端到端冒烟测试（自动拉起隔离临时 SQLite 库，不污染本地数据）
pnpm exec playwright install chromium   # 首次运行需安装浏览器
pnpm test:e2e
```

## 分支与文档

- `main`：纯净后端底座（供手写前端练习） · `dev`：完整全栈分支
- 架构、数据库与接口契约见 [CONTEXT.md](CONTEXT.md) 与 `docs/`。
