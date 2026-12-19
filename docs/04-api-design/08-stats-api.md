# 经营统计模块 API 设计

## GET /api/v1/admin/stats/overview

B 端查询经营概览首页核心指标，包含今日（UTC+8）与累计发生额、待办订单数、商品与低库存预警数、用户数及模拟代币池概览。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| low_stock_threshold | int | query | ❌ | 低库存预警阈值，`>= 0`，默认 `10` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "today": {
      "paid_order_count": 5,
      "gmv_cents": 4500,
      "refund_order_count": 1,
      "refund_cents": 700,
      "net_sales_cents": 3800,
      "recharge_cents": 10000
    },
    "total": {
      "paid_order_count": 120,
      "gmv_cents": 186000,
      "refund_order_count": 4,
      "refund_cents": 3200,
      "net_sales_cents": 182800,
      "recharge_cents": 250000
    },
    "pending_payment_orders": 2,
    "pending_fulfill_orders": 6,
    "on_sale_products": 38,
    "low_stock_threshold": 10,
    "low_stock_products": 3,
    "total_customers": 64,
    "total_balance_cents": 67200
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

## GET /api/v1/admin/stats/trends

B 端查询近 N 个 UTC+8 自然日的连续经营趋势（按发生额口径，无交易日期自动补零）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| days | int | query | ❌ | 统计天数，仅支持 `7`、`14`、`30`，默认 `7` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "days": 7,
    "timezone": "UTC+8",
    "items": [
      {
        "date": "2026-12-13",
        "paid_order_count": 0,
        "gmv_cents": 0,
        "refund_order_count": 0,
        "refund_cents": 0,
        "net_sales_cents": 0,
        "new_customers": 2
      },
      {
        "date": "2026-12-19",
        "paid_order_count": 5,
        "gmv_cents": 4500,
        "refund_order_count": 1,
        "refund_cents": 700,
        "net_sales_cents": 3800,
        "new_customers": 4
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
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/stats/top-products

B 端查询热销商品排行，通过 `range` 显式区分累计销量与近期有效订单明细聚合口径。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| range | string | query | ❌ | 统计范围：`all`（累计 `products.sales_count`，不返回 `sales_amount_cents`）、`7d`、`14d`、`30d`（近 N 个 UTC+8 自然日 `PAID`/`COMPLETED` 订单明细聚合），默认 `all` |
| limit | int | query | ❌ | 返回条数，范围 `1~50`，默认 `10` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "range": "7d",
    "items": [
      {
        "product_id": "3",
        "name": "可口可乐 500ml",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 24,
        "status": "ON_SALE",
        "sales_count": 18,
        "sales_amount_cents": 6300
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
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 500 | `INTERNAL_ERROR` |
