# 商品目录模块 API 设计

## GET /api/v1/categories

C 端公开获取全部启用中（`ACTIVE`）的商品分类列表，按 `sort_order ASC, id ASC` 排序。

**请求参数**

无请求参数

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": [
    {
      "id": "1",
      "name": "零食饮料",
      "sort_order": 1,
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z",
      "updated_at": "2026-12-18T12:00:00Z"
    }
  ]
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/products

C 端公开分页浏览商品，仅返回商品为 `ON_SALE` 且所属分类为 `ACTIVE` 的商品。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| category_id | string | query | ❌ | 分类 ID（正整数字符串） |
| keyword | string | query | ❌ | 按名称或简介不区分大小写模糊匹配 |
| sort | string | query | ❌ | 排序：`newest`（默认最新）、`price_asc`、`price_desc`、`sales_desc` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "category_id": "1",
        "name": "可口可乐 500ml",
        "description": "冰镇畅爽碳酸饮料",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 50,
        "sales_count": 0,
        "status": "ON_SALE",
        "created_at": "2026-12-18T12:00:00Z",
        "updated_at": "2026-12-18T12:00:00Z"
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
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/products/:id

C 端公开查看单个在售商品详情（下架或所属分类禁用时返回 404）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| id | string | path | ✅ | 商品 ID（正整数字符串） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml",
    "description": "冰镇畅爽碳酸饮料",
    "cover_path": "/uploads/products/2026/12/019b1234.jpg",
    "price_cents": 350,
    "stock": 50,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 404 | `PRODUCT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/categories

B 端查询全部分类列表（含已禁用分类），按 `sort_order ASC, id ASC` 排序。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": [
    {
      "id": "1",
      "name": "零食饮料",
      "sort_order": 1,
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z",
      "updated_at": "2026-12-18T12:00:00Z"
    }
  ]
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/categories

B 端新增商品分类。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| name | string | body | ✅ | 分类名称，1~32 字符，全局唯一 |
| sort_order | int | body | ❌ | 排序值，默认 `0` |
| status | string | body | ❌ | 状态：`ACTIVE`（默认）、`DISABLED` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "name": "零食饮料",
    "sort_order": 1,
    "status": "ACTIVE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:00:00Z"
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
| 409 | `CATEGORY_NAME_EXISTS` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/admin/categories/:id

B 端编辑商品分类名称、排序与启用状态。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 分类 ID |
| name | string | body | ✅ | 分类名称，1~32 字符 |
| sort_order | int | body | ❌ | 排序值 |
| status | string | body | ❌ | 状态：`ACTIVE`、`DISABLED`（留空保持原状态） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "name": "饮品零食",
    "sort_order": 2,
    "status": "ACTIVE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:05:00Z"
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
| 404 | `CATEGORY_NOT_FOUND` |
| 409 | `CATEGORY_NAME_EXISTS` |
| 500 | `INTERNAL_ERROR` |

## DELETE /api/v1/admin/categories/:id

B 端删除商品分类，分类下存在任意商品时拒绝删除。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 分类 ID |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功"
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `CATEGORY_NOT_FOUND` |
| 409 | `CATEGORY_IN_USE` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/products

B 端分页查询与筛选全量商品列表（含下架商品与禁用分类下的商品）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| category_id | string | query | ❌ | 分类 ID |
| keyword | string | query | ❌ | 按名称或简介模糊匹配 |
| status | string | query | ❌ | 状态筛选：`ON_SALE`、`OFF_SALE` |
| max_stock | int | query | ❌ | 最大库存阈值（`>= 0`），用于筛选低库存或售罄商品 |
| sort | string | query | ❌ | 排序：`newest`、`price_asc`、`price_desc`、`sales_desc` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "category_id": "1",
        "name": "可口可乐 500ml",
        "description": "冰镇畅爽碳酸饮料",
        "cover_path": "/uploads/products/2026/12/019b1234.jpg",
        "price_cents": 350,
        "stock": 50,
        "sales_count": 0,
        "status": "ON_SALE",
        "created_at": "2026-12-18T12:00:00Z",
        "updated_at": "2026-12-18T12:00:00Z"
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
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/products/:id

B 端查看任意商品详情（含下架商品）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 商品 ID |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml",
    "description": "冰镇畅爽碳酸饮料",
    "cover_path": "/uploads/products/2026/12/019b1234.jpg",
    "price_cents": 350,
    "stock": 50,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `PRODUCT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/products

B 端新增商品并设置初始库存与价格（分）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| category_id | string | body | ✅ | 所属分类 ID |
| name | string | body | ✅ | 商品名称，1~80 字符 |
| description | string | body | ❌ | 商品简介，最多 500 字符 |
| price_cents | int64 | body | ✅ | 价格（分），须 `>= 0` |
| stock | int | body | ❌ | 初始库存，默认 `0`，须 `>= 0` |
| status | string | body | ❌ | 状态：`ON_SALE`（默认）、`OFF_SALE` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml",
    "description": "冰镇畅爽碳酸饮料",
    "cover_path": "",
    "price_cents": 350,
    "stock": 50,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:00:00Z"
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
| 404 | `CATEGORY_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/admin/products/:id

B 端编辑商品基础信息、分类、价格与上下架状态，不覆盖库存、销量与封面路径。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 商品 ID |
| category_id | string | body | ✅ | 所属分类 ID |
| name | string | body | ✅ | 商品名称，1~80 字符 |
| description | string | body | ❌ | 商品简介，最多 500 字符 |
| price_cents | int64 | body | ✅ | 价格（分），须 `>= 0` |
| status | string | body | ❌ | 状态：`ON_SALE`、`OFF_SALE`（留空保持原状态） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml 冰镇",
    "description": "校园超市直供",
    "cover_path": "/uploads/products/2026/12/019b1234.jpg",
    "price_cents": 350,
    "stock": 50,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:10:00Z"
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
| 404 | `CATEGORY_NOT_FOUND` |
| 404 | `PRODUCT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/products/:id/cover

B 端上传并更换商品封面主图，遵循 `upload.max_size_mb` 配置（默认 10MB），相对路径入库并安全清理旧图。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 商品 ID |
| file | file | body | ✅ | `multipart/form-data` 图片文件字段 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml 冰镇",
    "description": "校园超市直供",
    "cover_path": "/uploads/products/2026/12/019b5678.webp",
    "price_cents": 350,
    "stock": 50,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:12:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `PRODUCT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## PATCH /api/v1/admin/products/status

B 端批量上架或下架商品（单条传单元素数组，单次上限 50 条）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| ids | string[] | body | ✅ | 商品 ID 列表（正整数字符串），单次上限 50 条 |
| status | string | body | ✅ | 目标状态：`ON_SALE`（上架）、`OFF_SALE`（下架） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "updated_count": 2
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
| 404 | `PRODUCT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## PATCH /api/v1/admin/products/:id/stock

B 端按增量原子增减商品库存（`delta > 0` 补货，`delta < 0` 扣减），保证库存不小于 0。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 商品 ID |
| delta | int | body | ✅ | 库存增量，不可为 `0` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "category_id": "1",
    "name": "可口可乐 500ml 冰镇",
    "description": "校园超市直供",
    "cover_path": "/uploads/products/2026/12/019b5678.webp",
    "price_cents": 350,
    "stock": 70,
    "sales_count": 0,
    "status": "ON_SALE",
    "created_at": "2026-12-18T12:00:00Z",
    "updated_at": "2026-12-18T12:15:00Z"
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
| 404 | `PRODUCT_NOT_FOUND` |
| 409 | `INSUFFICIENT_STOCK` |
| 500 | `INTERNAL_ERROR` |
