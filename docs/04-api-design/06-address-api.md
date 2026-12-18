# 收货地址模块 API 设计

## GET /api/v1/addresses

获取当前登录 C 端用户的校园收货地址列表（默认地址置顶，其余按最新倒序）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": [
    {
      "id": "1",
      "account_id": "2",
      "recipient_name": "张三",
      "phone": "13800138000",
      "building": "北苑 3 栋",
      "room": "405",
      "is_default": true,
      "created_at": "2026-12-18T12:30:00Z",
      "updated_at": "2026-12-18T12:30:00Z"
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
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/addresses

新增校园收货地址（每账号最多 10 条，首条自动设为默认，勾选默认时自动取消旧默认）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| recipient_name | string | body | ✅ | 收货人姓名，1~32 字符 |
| phone | string | body | ✅ | 11 位中国大陆手机号 |
| building | string | body | ✅ | 宿舍楼栋/区域，1~64 字符 |
| room | string | body | ✅ | 宿舍门牌号，1~32 字符 |
| is_default | bool | body | ❌ | 是否设为默认地址（首条地址强制为 `true`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "account_id": "2",
    "recipient_name": "张三",
    "phone": "13800138000",
    "building": "北苑 3 栋",
    "room": "405",
    "is_default": true,
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:30:00Z"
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
| 409 | `ADDRESS_LIMIT_EXCEEDED` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/addresses/:id

编辑指定收货地址；若取消当前默认地址且存在其他地址，则自动顺延最新一条其他地址为默认。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| id | string | path | ✅ | 收货地址 ID |
| recipient_name | string | body | ✅ | 收货人姓名，1~32 字符 |
| phone | string | body | ✅ | 11 位中国大陆手机号 |
| building | string | body | ✅ | 宿舍楼栋/区域，1~64 字符 |
| room | string | body | ✅ | 宿舍门牌号，1~32 字符 |
| is_default | bool | body | ❌ | 是否设为默认地址（省略则保持原状态；显式传 `false` 取消默认并按规则顺延） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "account_id": "2",
    "recipient_name": "李四",
    "phone": "13900139000",
    "building": "南苑 2 栋",
    "room": "201",
    "is_default": true,
    "created_at": "2026-12-18T12:30:00Z",
    "updated_at": "2026-12-18T12:35:00Z"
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
| 404 | `ADDRESS_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## PATCH /api/v1/addresses/:id/default

将指定收货地址设为当前用户的唯一默认地址。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| id | string | path | ✅ | 收货地址 ID |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "2",
    "account_id": "2",
    "recipient_name": "李四",
    "phone": "13900139000",
    "building": "南苑 2 栋",
    "room": "201",
    "is_default": true,
    "created_at": "2026-12-18T12:32:00Z",
    "updated_at": "2026-12-18T12:36:00Z"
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
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ADDRESS_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## DELETE /api/v1/addresses/:id

物理删除指定收货地址；若删除默认地址且仍有其他地址，则自动将最新一条顺延为默认地址。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| id | string | path | ✅ | 收货地址 ID |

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
| 403 | `ACCOUNT_DISABLED` |
| 404 | `ADDRESS_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |
