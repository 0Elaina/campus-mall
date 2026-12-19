# 订单模块 API 设计

## POST /api/v1/orders

C 端创建待支付订单（`CART` 模式仅结算已勾选且可购条目并保留失效品，同事务预扣库存并清理已购条目）；强制 `Idempotency-Key` 防重。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| Idempotency-Key | string | header | ✅ | 幂等键，1~64 位可见 ASCII 字符 |
| source | string | body | ✅ | 下单来源：`CART`（购物车勾选结算）、`DIRECT`（立即购买） |
| fulfillment_type | string | body | ✅ | 履约方式：`DELIVERY`（宿舍配送）、`PICKUP`（到店自提） |
| address_id | string | body | ❌ | 收货地址 ID（`DELIVERY` 时必填） |
| recipient_name | string | body | ❌ | 自提联系人姓名，1~32 字符（`PICKUP` 时必填） |
| recipient_phone | string | body | ❌ | 自提联系人 11 位手机号（`PICKUP` 时必填） |
| remark | string | body | ❌ | 买家备注，最多 120 字符 |
| items | array | body | ❌ | 直购商品列表 `[{product_id, quantity}]`（`DIRECT` 时必填，最多 50 种、单品 `1~99`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "DELIVERY",
    "status": "PENDING_PAYMENT",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "北苑 3 栋",
    "delivery_room": "405",
    "pickup_code": "",
    "remark": "放门口即可",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:30:00Z",
    "items": [
      {
        "id": "1",
        "product_id": "3",
        "product_name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "unit_price_cents": 350,
        "quantity": 2,
        "subtotal_cents": 700
      }
    ]
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 400 | `ORDER_EMPTY_ITEMS` |
| 400 | `QUANTITY_LIMIT_EXCEEDED` |
| 400 | `ORDER_IDEMPOTENCY_KEY_REQUIRED` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ADDRESS_NOT_FOUND` |
| 404 | `PRODUCT_NOT_FOUND` |
| 409 | `INSUFFICIENT_STOCK` |
| 409 | `ORDER_IDEMPOTENCY_CONFLICT` |
| 409 | `STORE_CLOSED` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/orders

C 端分页查询当前登录用户的订单列表（含订单商品明细），按订单 ID 倒序返回。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| status | string | query | ❌ | 状态筛选：`PENDING_PAYMENT`、`PAID`、`COMPLETED`、`CANCELLED` |
| fulfillment_type | string | query | ❌ | 履约方式：`DELIVERY`、`PICKUP` |
| order_no | string | query | ❌ | 精确匹配订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "order_no": "019b1234-5678-7000-8000-000000000010",
        "account_id": "2",
        "fulfillment_type": "DELIVERY",
        "status": "PAID",
        "total_amount_cents": 700,
        "item_count": 2,
        "recipient_name": "张三",
        "recipient_phone": "13800138000",
        "delivery_building": "北苑 3 栋",
        "delivery_room": "405",
        "pickup_code": "",
        "remark": "放门口即可",
        "pay_expires_at": "2026-12-18T12:45:00Z",
        "paid_at": "2026-12-18T12:31:00Z",
        "auto_complete_at": "2026-12-19T12:31:00Z",
        "created_at": "2026-12-18T12:30:00Z",
        "updated_at": "2026-12-18T12:31:00Z",
        "items": []
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 20
  }
}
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
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/orders/:order_no

C 端查看当前登录用户的单笔订单详情。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| order_no | string | path | ✅ | 订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "PICKUP",
    "status": "PAID",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "",
    "delivery_room": "",
    "pickup_code": "482910",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:31:00Z",
    "items": []
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ORDER_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/orders/:order_no/pay

C 端使用 1:1 模拟代币支付待支付订单，同事务扣款、流转 `PAID` 并累加商品销量；强制 `Idempotency-Key` 支持同键重试回放（含零元订单及后续流转状态）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| Idempotency-Key | string | header | ✅ | 幂等键，1~64 位可见 ASCII 字符 |
| order_no | string | path | ✅ | 订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "DELIVERY",
    "status": "PAID",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "北苑 3 栋",
    "delivery_room": "405",
    "pickup_code": "",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:31:00Z",
    "items": []
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `VALIDATION_ERROR` |
| 400 | `ORDER_IDEMPOTENCY_KEY_REQUIRED` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ORDER_NOT_FOUND` |
| 409 | `ORDER_STATUS_INVALID` |
| 409 | `ORDER_PAY_EXPIRED` |
| 409 | `INSUFFICIENT_BALANCE` |
| 409 | `IDEMPOTENCY_CONFLICT` |
| 409 | `ORDER_IDEMPOTENCY_CONFLICT` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/orders/:order_no/cancel

C 端取消个人未完成订单（`PENDING_PAYMENT` 回补库存；`PAID` 同事务全额退回代币、回扣销量并回补库存）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| order_no | string | path | ✅ | 订单号 |
| reason | string | body | ❌ | 取消原因，最多 120 字符，留空默认 `"买家主动取消"` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "DELIVERY",
    "status": "CANCELLED",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "北苑 3 栋",
    "delivery_room": "405",
    "pickup_code": "",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "cancelled_at": "2026-12-18T12:33:00Z",
    "cancel_actor": "BUYER",
    "cancel_reason": "买错了",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:33:00Z",
    "items": []
  }
}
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
| 404 | `ORDER_NOT_FOUND` |
| 409 | `ORDER_STATUS_INVALID` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/orders/:order_no/confirm

C 端自助确认收货或确认已自提，将 `PAID` 订单流转至 `COMPLETED`。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| order_no | string | path | ✅ | 订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "DELIVERY",
    "status": "COMPLETED",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "北苑 3 栋",
    "delivery_room": "405",
    "pickup_code": "",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "completed_at": "2026-12-18T12:50:00Z",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:50:00Z",
    "items": []
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ORDER_NOT_FOUND` |
| 409 | `ORDER_STATUS_INVALID` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/orders

B 端分页查询与筛选全平台订单列表（含订单明细）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| account_id | string | query | ❌ | 目标下单用户 ID |
| status | string | query | ❌ | 状态筛选：`PENDING_PAYMENT`、`PAID`、`COMPLETED`、`CANCELLED` |
| fulfillment_type | string | query | ❌ | 履约方式：`DELIVERY`、`PICKUP` |
| order_no | string | query | ❌ | 精确匹配订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [],
    "total": 0,
    "page": 1,
    "page_size": 20
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/orders/:order_no

B 端查看全平台任意单笔订单详情。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| order_no | string | path | ✅ | 订单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "PICKUP",
    "status": "PAID",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "",
    "delivery_room": "",
    "pickup_code": "482910",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:31:00Z",
    "items": []
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `ORDER_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/orders/complete

B 端按需批量将 `PAID` 订单标记为 `COMPLETED`（单条传单元素数组，单次上限 50 条）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| order_nos | string[] | body | ✅ | 订单号列表，单次上限 50 条 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "completed_count": 2
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `ORDER_NOT_FOUND` |
| 409 | `ORDER_STATUS_INVALID` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/orders/:order_no/cancel

B 端取消未完成订单并填写原因（`PENDING_PAYMENT` 回补库存；`PAID` 同事务全额退回代币、回扣销量并回补库存）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| order_no | string | path | ✅ | 订单号 |
| reason | string | body | ✅ | 取消原因，1~120 字符 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "order_no": "019b1234-5678-7000-8000-000000000010",
    "account_id": "2",
    "fulfillment_type": "DELIVERY",
    "status": "CANCELLED",
    "total_amount_cents": 700,
    "item_count": 2,
    "recipient_name": "张三",
    "recipient_phone": "13800138000",
    "delivery_building": "北苑 3 栋",
    "delivery_room": "405",
    "pickup_code": "",
    "remark": "",
    "pay_expires_at": "2026-12-18T12:45:00Z",
    "paid_at": "2026-12-18T12:31:00Z",
    "auto_complete_at": "2026-12-19T12:31:00Z",
    "cancelled_at": "2026-12-18T12:34:00Z",
    "cancel_actor": "MERCHANT",
    "cancel_reason": "商品缺货",
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:34:00Z",
    "items": []
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `ORDER_NOT_FOUND` |
| 409 | `ORDER_STATUS_INVALID` |
| 500 | `INTERNAL_ERROR` |
