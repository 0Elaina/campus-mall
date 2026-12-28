# 账号模块 API 设计

## PATCH /api/v1/account/profile

修改当前已认证账号的显示昵称（C 端与 B 端通用）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | `Bearer <access_token>` |
| nickname | string | body | ✅ | 去除首尾空白后非空，最多 32 个字符 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "username": "alice",
    "nickname": "小爱",
    "avatar_path": "/uploads/avatars/2026/12/019b1234.jpg",
    "account_type": "USER",
    "role": "USER",
    "status": "ACTIVE",
    "auth_methods": ["password"],
    "created_at": "2026-12-18T12:00:00Z"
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
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/account/avatar

上传并更换当前已认证账号的头像（C 端与 B 端通用），大小上限跟随 `upload.max_size_mb` 配置（默认 10MB），支持 `jpeg/png/webp/gif`，库内存储相对路径并自动清理旧头像。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | `Bearer <access_token>` |
| file | file | body | ✅ | `multipart/form-data` 图片文件字段 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "username": "alice",
    "nickname": "小爱",
    "avatar_path": "/uploads/avatars/2026/12/019b5678.webp",
    "account_type": "USER",
    "role": "USER",
    "status": "ACTIVE",
    "auth_methods": ["password"],
    "created_at": "2026-12-18T12:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/account/password

修改当前已认证账号密码（C 端与 B 端通用，仅限已设置本地密码的账号），成功后同事务吊销该账号全部有效会话，需重新登录；纯 OAuth 账号不支持设置或修改本地密码。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | `Bearer <access_token>` |
| old_password | string | body | ✅ | 当前登录密码 |
| new_password | string | body | ✅ | 新密码，6~64 位英文字母、数字或常见 ASCII 符号，且不能与原密码相同 |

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
| 400 | `VALIDATION_ERROR` |
| 400 | `INVALID_OLD_PASSWORD` |
| 400 | `PASSWORD_UNCHANGED` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `ACCOUNT_DISABLED` |
| 409 | `PASSWORD_NOT_CONFIGURED` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/accounts

B 端分页查询与筛选 C 端（`USER`）账号列表，按账号 ID 倒序返回。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| keyword | string | query | ❌ | 按 `username` 或 `nickname` 不区分大小写模糊匹配 |
| status | string | query | ❌ | 状态筛选：`ACTIVE`（启用）、`DISABLED`（禁用） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "2",
        "username": "alice",
        "nickname": "小爱",
        "avatar_path": "/uploads/avatars/2026/12/019b5678.webp",
        "account_type": "USER",
        "role": "USER",
        "status": "ACTIVE",
        "auth_methods": ["password", "github"],
        "created_at": "2026-12-18T12:00:00Z"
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

## PATCH /api/v1/admin/accounts/status

B 端批量启用或禁用 C 端（`USER`）账号（单条操作传单元素数组），禁用时同事务批量吊销对应账号全部有效会话。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| ids | string[] | body | ✅ | 目标 C 端账号 ID 列表（正整数字符串），单次上限 50 条 |
| status | string | body | ✅ | 目标状态：`ACTIVE`（启用）、`DISABLED`（禁用） |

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
| 404 | `ACCOUNT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/admin/accounts/:id/password

B 端重置指定 C 端（`USER`）账号登录密码，并同事务吊销其全部有效会话；仅允许已设置本地密码的账号，纯 OAuth 账号明确拒绝。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| id | string | path | ✅ | 目标 C 端账号 ID（正整数字符串） |
| new_password | string | body | ✅ | 新密码，6~64 位英文字母、数字或常见 ASCII 符号 |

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
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `ACCOUNT_NOT_FOUND` |
| 409 | `PASSWORD_NOT_CONFIGURED` |
| 500 | `INTERNAL_ERROR` |
