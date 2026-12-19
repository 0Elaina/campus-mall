# AI 模块 API 设计

## POST /api/v1/ai/chat

C 端无状态多轮智能导购与客服流式对话（SSE）；开流前校验失败返回标准 `ApiResponse` JSON，开流后推送 `status`/`delta`/`done`/`error` 事件。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| messages | array | body | ✅ | 对话历史列表（1~20 条），元素为 `{role, content}`，末条须为 `user` |
| messages[].role | string | body | ✅ | 角色枚举：`user`（用户提问）、`assistant`（历史助手回复） |
| messages[].content | string | body | ✅ | 消息内容，去空白非空，最多 2000 字符 |

**响应示例**

```text
Content-Type: text/event-stream; charset=utf-8

event: status
data: {"tool":"search_products","message":"正在检索在售商品..."}

event: delta
data: {"content":"为您推荐可口可乐 500ml，价格 3.50 元。"}

event: done
data: {"used_tools":["search_products"],"recommended_products":[{"product_id":"1","name":"可口可乐 500ml","cover_path":"/uploads/products/seed/cola-500.png","price_cents":350,"stock":66}]}

event: error
data: {"code":"AI_UPSTREAM_ERROR","message":"AI 服务响应异常, 请稍后重试"}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 502 | `AI_UPSTREAM_ERROR` |
| 503 | `AI_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/ai/chat

B 端无状态多轮只读经营问答流式对话（SSE）；事件格式与错误码语义同 C 端接口，可用工具集仅限只读经营与商品/订单查询。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| messages | array | body | ✅ | 对话历史列表（1~20 条），元素为 `{role, content}`，末条须为 `user` |
| messages[].role | string | body | ✅ | 角色枚举：`user`（用户提问）、`assistant`（历史助手回复） |
| messages[].content | string | body | ✅ | 消息内容，去空白非空，最多 2000 字符 |

**响应示例**

```text
Content-Type: text/event-stream; charset=utf-8

event: status
data: {"tool":"get_stats_overview","message":"正在汇总经营概览..."}

event: delta
data: {"content":"今日(UTC+8)成交 2 笔，净额 40.60 元。"}

event: done
data: {"used_tools":["get_stats_overview"],"recommended_products":[]}

event: error
data: {"code":"AI_UPSTREAM_ERROR","message":"AI 服务响应异常, 请稍后重试"}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 502 | `AI_UPSTREAM_ERROR` |
| 503 | `AI_DISABLED` |
| 500 | `INTERNAL_ERROR` |
