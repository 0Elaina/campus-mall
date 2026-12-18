# 购物车模块 API 设计

## GET /api/v1/cart

获取当前登录 C 端用户的完整购物车明细，实时联查商品与分类最新状态并计算可结算汇总（失效条目不计入 `selected_quantity` 与 `selected_amount_cents`）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "product_id": "3",
        "product_name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 20,
        "quantity": 2,
        "subtotal_cents": 700,
        "selected": true,
        "available": true,
        "unavailable_reason": "",
        "updated_at": "2026-12-18T12:20:00Z"
      }
    ],
    "total_items": 1,
    "total_quantity": 2,
    "unavailable_count": 0,
    "selected_quantity": 2,
    "selected_amount_cents": 700,
    "all_selected": true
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
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/cart/items

向当前登录 C 端用户的购物车添加商品（已存在则累加数量并设为勾选），单车最多 50 种商品、单品最多 99 件，并校验商品在售且库存充足。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| product_id | string | body | ✅ | 目标商品 ID（正整数字符串） |
| quantity | int | body | ✅ | 本次新增数量，范围 `1 ~ 99`（累加后不超过 99 且不超过库存） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "product_id": "3",
        "product_name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 20,
        "quantity": 2,
        "subtotal_cents": 700,
        "selected": true,
        "available": true,
        "unavailable_reason": "",
        "updated_at": "2026-12-18T12:20:00Z"
      }
    ],
    "total_items": 1,
    "total_quantity": 2,
    "unavailable_count": 0,
    "selected_quantity": 2,
    "selected_amount_cents": 700,
    "all_selected": true
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 400 | `QUANTITY_LIMIT_EXCEEDED` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `PRODUCT_NOT_FOUND` |
| 409 | `CART_LIMIT_EXCEEDED` |
| 409 | `INSUFFICIENT_STOCK` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/cart/items/:product_id

直接修改购物车中指定商品的购买数量（`1 ~ 99`），并校验商品在售且库存充足。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| product_id | string | path | ✅ | 商品 ID（正整数字符串） |
| quantity | int | body | ✅ | 目标数量，范围 `1 ~ 99`（且不超过当前商品库存） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "product_id": "3",
        "product_name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 20,
        "quantity": 5,
        "subtotal_cents": 1750,
        "selected": true,
        "available": true,
        "unavailable_reason": "",
        "updated_at": "2026-12-18T12:22:00Z"
      }
    ],
    "total_items": 1,
    "total_quantity": 5,
    "unavailable_count": 0,
    "selected_quantity": 5,
    "selected_amount_cents": 1750,
    "all_selected": true
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 400 | `QUANTITY_LIMIT_EXCEEDED` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 404 | `CART_ITEM_NOT_FOUND` |
| 404 | `PRODUCT_NOT_FOUND` |
| 409 | `INSUFFICIENT_STOCK` |
| 500 | `INTERNAL_ERROR` |

## PATCH /api/v1/cart/items/selected

批量设置购物车条目的勾选状态（`all=true` 时覆盖整车，否则按 `product_ids` 批量设置）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| product_ids | string[] | body | ❌ | 商品 ID 列表（`all=false` 时必填，单次上限 50） |
| all | bool | body | ❌ | 是否全选/全不选整车，默认 `false` |
| selected | bool | body | ✅ | 目标勾选状态：`true`（勾选）、`false`（取消勾选） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "product_id": "3",
        "product_name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 20,
        "quantity": 5,
        "subtotal_cents": 1750,
        "selected": false,
        "available": true,
        "unavailable_reason": "",
        "updated_at": "2026-12-18T12:24:00Z"
      }
    ],
    "total_items": 1,
    "total_quantity": 5,
    "unavailable_count": 0,
    "selected_quantity": 0,
    "selected_amount_cents": 0,
    "all_selected": false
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
| 404 | `CART_ITEM_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/cart/items/remove

批量移除购物车中指定的商品（单条删除传单元素数组）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| product_ids | string[] | body | ✅ | 待移除的商品 ID 列表（单次上限 50） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [],
    "total_items": 0,
    "total_quantity": 0,
    "unavailable_count": 0,
    "selected_quantity": 0,
    "selected_amount_cents": 0,
    "all_selected": false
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
| 404 | `CART_ITEM_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## DELETE /api/v1/cart

清空当前登录 C 端用户的全部购物车条目。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [],
    "total_items": 0,
    "total_quantity": 0,
    "unavailable_count": 0,
    "selected_quantity": 0,
    "selected_amount_cents": 0,
    "all_selected": false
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
| 500 | `INTERNAL_ERROR` |
