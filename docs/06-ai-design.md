# AI 模块设计

## 1. 定位与技术路线

- **轻量实时架构**：校园超市商品体量小且价格、库存、订单与营业态均为强实时结构化数据，采用 **OpenAI 兼容 `/chat/completions` 流式接口（基于 `github.com/sashabaranov/go-openai`）+ 原生 Function Calling（工具调用）**，不引入向量数据库、RAG 切片管道或外部 Python 服务。
- **双端共用、工具严格隔离**：单个 `ai` 模块同时服务 C 端智能导购客服（`AudienceCustomer`）与 B 端经营问答助手（`AudienceMerchant`），通过路由层区分鉴权与可用工具集。
- **无状态多轮与默认关闭**：请求体携带最近对话历史（最多 20 条，单条最多 2000 字符），不新增数据库表与迁移；`ai.enabled` 默认 `false`，密钥不入库（仅经 `config.local.yaml` 或 `CAMPUS_MALL_AI_API_KEY` 注入），未启用时不影响服务启动，调用返回 `503 AI_DISABLED`；默认配置 `ai.reasoning_effort: "none"` 关闭思考模式，避免无状态跨请求多轮对话因历史缺少 `reasoning_content` 被上游拒绝（其他兼容端点可设为空串）。

## 2. 流式对话与工具调用流程

1. 开流前校验：认证主体 -> 账号启用状态（复用 `auth.Service.CurrentAccount`，禁用直接返 `403 ACCOUNT_DISABLED`） -> JSON 绑定 -> 开关状态与消息列表合法性（`role` 仅允许 `user` 或 `assistant`，末条须为 `user`）；未通过时返回标准 `ApiResponse` JSON 信封。
2. 服务端在消息头部注入对应端系统提示词，开启 `text/event-stream` 响应流并全程以 `stream: true` 请求上游模型：
   - 若上游返回 `delta.reasoning_content`，完整拼接并随助手消息回传（兼容 DeepSeek 等默认开启思考模式的模型）；
   - 若上游返回 `delta.content`，即时推送 `event: delta`；
   - 若上游返回分片 `delta.tool_calls`，按 `index` 拼完整工具调用；流结束后校验 `finish_reason`（拦截 `length`、`content_filter`、异常断流及不完整工具参数 JSON），推送 `event: status` 执行只读工具并将结果回传继续流式轮次。
3. 单次对话工具调用最多 `ai.max_tool_steps` 轮（默认 `4`）；若达到上限仍未收尾，末轮传入 `tool_choice: "none"` 强制生成文字总结。
4. 结束时发送 `event: done`，携带 `used_tools` 与真实商品摘要卡片 `recommended_products`；客户端断开连接时经 `Context` 自动取消上游请求。

## 3. Prompt 设计约束

- **C 端提示词**：所有商品、分类、店铺状态、本人订单与余额必须通过工具获取，严禁编造；金额单位为整数“分”（`100` 分 = ¥1.00 = 1.00 代币），回复时换算为元；仅做信息查询与商品推荐，不代用户下单/支付/取消/加购。
- **B 端提示词**：所有成交、退款、净额、充值、余额、热销、低库存与店铺状态必须来自工具查询，注明统计范围与 UTC+8 自然日口径；仅提供只读分析与操作建议。

## 4. 只读工具集与安全边界

所有工具均严格复用对应业务模块现有 `Service`（不绕权、不直写 SQL、全部只读）：

### C 端工具集（强制注入服务端 `principal.UserID`）

| 工具名 | 参数 | 复用能力与说明 |
| --- | --- | --- |
| `list_categories` | 无 | `catalog.CategoryService.List(ctx, true)`，查询启用分类 |
| `search_products` | `keyword`、`category_id`、`max_price_cents`、`sort`、`limit` | `catalog.ProductService.List`（`OnlyVisible: true`，`max_price_cents` 下沉 SQL 分页前过滤），收集真实商品供卡片返回 |
| `get_store_info` | 无 | `store.Service.Get`，查询营业状态、时间、自提点与公告 |
| `get_my_orders` | `status`、`limit` | `order.Service.List`（强制 `AccountID = principal.UserID`、`requireActiveCustomer = true`），脱敏剔除姓名/手机号/地址/取货码/备注 |
| `get_my_wallet` | 无 | `wallet.Service.GetMyWallet(ctx, principal.UserID)` |

### B 端工具集（仅挂载管理端路由）

| 工具名 | 参数 | 复用能力与说明 |
| --- | --- | --- |
| `get_stats_overview` | `low_stock_threshold` | `stats.Service.Overview` |
| `get_stats_trends` | `days`（`7`/`14`/`30`） | `stats.Service.Trends` |
| `get_top_products` | `range`（`all`/`7d`/`14d`/`30d`）、`limit` | `stats.Service.TopProducts` |
| `list_low_stock_products` | `max_stock`、`limit` | `catalog.ProductService.List`（`OnlyVisible: false`） |
| `list_orders` | `status`、`fulfillment_type`、`order_no`、`limit` | `order.Service.List`（`requireActiveCustomer = false`），脱敏剔除消费者 PII 字段 |
| `get_store_info` | 无 | `store.Service.Get` |

## 5. 商品推荐卡片防幻觉机制

- 仅当 C 端 `search_products` 工具从数据库真实查回商品时，才会将其摘要（`product_id`、`name`、`cover_path`、`price_cents`、`stock`）收集进本轮去重集合（上限 `6` 条）。
- 对话结束时通过 `event: done` 的 `recommended_products` 下发；前端卡片渲染与“加入购物车”动作以结构化真实数据为准，不信任模型文本解析出的 ID 或价格。
