# 认证模块 API 设计

## POST /api/v1/auth/register

注册新的 C 端（`USER`）账号，成功后直接签发访问令牌与刷新令牌。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| username | string | body | ✅ | 4~32 位，仅允许英文字母、数字及常见 ASCII 符号 |
| password | string | body | ✅ | 6~64 位，仅允许英文字母、数字及常见 ASCII 符号 |
| nickname | string | body | ❌ | 最多 32 个字符，留空时默认与 `username` 一致 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "access_token": "<jwt-access-token>",
    "access_expires_at": "2026-12-18T12:30:00Z",
    "refresh_token": "<jwt-refresh-token>",
    "refresh_expires_at": "2026-12-25T12:00:00Z",
    "account": {
      "id": "1",
      "username": "alice",
      "nickname": "alice",
      "avatar_path": "",
      "account_type": "USER",
      "role": "USER",
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 409 | `USERNAME_ALREADY_EXISTS` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/login

C 端账号登录（仅允许 `account_type = USER`），成功后创建独立会话并返回双令牌。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| username | string | body | ✅ | 登录用户名 |
| password | string | body | ✅ | 登录密码 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "access_token": "<jwt-access-token>",
    "access_expires_at": "2026-12-18T12:30:00Z",
    "refresh_token": "<jwt-refresh-token>",
    "refresh_expires_at": "2026-12-25T12:00:00Z",
    "account": {
      "id": "1",
      "username": "alice",
      "nickname": "alice",
      "avatar_path": "",
      "account_type": "USER",
      "role": "USER",
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `INVALID_CREDENTIALS` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/auth/login

B 端管理账号登录（仅允许 `account_type = ADMIN`），与 C 端登录复用同一业务逻辑。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| username | string | body | ✅ | 登录用户名 |
| password | string | body | ✅ | 登录密码 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "access_token": "<jwt-access-token>",
    "access_expires_at": "2026-12-18T12:30:00Z",
    "refresh_token": "<jwt-refresh-token>",
    "refresh_expires_at": "2026-12-25T12:00:00Z",
    "account": {
      "id": "1",
      "username": "admin",
      "nickname": "超市管理员",
      "avatar_path": "",
      "account_type": "ADMIN",
      "role": "ADMIN",
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `INVALID_CREDENTIALS` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/refresh

使用有效刷新令牌原子轮换会话 `jti`，并签发新的访问令牌与刷新令牌（C 端与 B 端通用）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| refresh_token | string | body | ✅ | 有效的 JWT 刷新令牌 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "access_token": "<new-jwt-access-token>",
    "access_expires_at": "2026-12-18T13:00:00Z",
    "refresh_token": "<new-jwt-refresh-token>",
    "refresh_expires_at": "2026-12-25T12:30:00Z",
    "account": {
      "id": "1",
      "username": "alice",
      "nickname": "alice",
      "avatar_path": "",
      "account_type": "USER",
      "role": "USER",
      "status": "ACTIVE",
      "created_at": "2026-12-18T12:00:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 401 | `INVALID_REFRESH_TOKEN` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/logout

吊销指定刷新令牌对应的单端会话（幂等，不影响同一账号的其他端会话）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| refresh_token | string | body | ✅ | 待吊销的 JWT 刷新令牌 |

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
| 401 | `INVALID_REFRESH_TOKEN` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/auth/me

获取当前已认证账号的最新基础信息（C 端与 B 端通用）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | `Bearer <access_token>` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "username": "alice",
    "nickname": "alice",
    "avatar_path": "",
    "account_type": "USER",
    "role": "USER",
    "status": "ACTIVE",
    "created_at": "2026-12-18T12:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |
