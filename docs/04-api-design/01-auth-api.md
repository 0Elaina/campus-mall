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
      "auth_methods": ["password"],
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
      "auth_methods": ["password"],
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
      "auth_methods": ["password"],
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
      "auth_methods": ["password"],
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
    "auth_methods": ["password"],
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

## GET /api/v1/auth/oauth/providers

查询当前已启用的 C 端第三方登录提供方，按固定顺序返回，未配置凭据的提供方不出现。

**请求参数**

无请求参数

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "providers": ["github", "google"]
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/oauth/{provider}/authorize

发起 C 端第三方登录或首次注册授权，返回第三方授权地址供浏览器跳转。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| provider | string | path | ✅ | 第三方提供方：`github`、`google` |
| return_to | string | body | ❌ | 授权完成后回跳的站内相对路径，最长 512 字符，默认 `/`；禁止外部地址与协议相对地址 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "authorize_url": "https://github.com/login/oauth/authorize?client_id=...&state=...&code_challenge=...&code_challenge_method=S256",
    "state": "<one-time-oauth-state>"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 404 | `OAUTH_PROVIDER_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/auth/oauth/{provider}/callback

接收 GitHub / Google 浏览器回调，消费一次性授权状态并交换外部身份，仅签发短期一次性待确认凭证，不在回调阶段建号、绑定或签发会话；随后以 `302 Found` 跳转至 Web 结果页。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| provider | string | path | ✅ | 第三方提供方：`github`、`google` |
| state | string | query | ✅ | 发起授权时生成的一次性状态，与提供方、PKCE verifier、用途及回跳路径绑定 |
| code | string | query | ❌ | 提供方授权成功时返回的授权码，由后端交换外部身份 |
| error | string | query | ❌ | 提供方拒绝授权时返回的错误，`access_denied` 映射为 `OAUTH_PROVIDER_DENIED` |

**响应示例**

回调不返回 JSON 信封，而是重定向到 `{oauth.web_base_url}/auth/oauth/callback`：

```text
登录待确认：?status=success&intent=login&provider=github&state=<一次性授权状态>&return_to=%2Fcheckout#code=<60 秒有效的待确认凭证>
绑定待确认：?status=success&intent=bind&provider=github&state=<一次性授权状态>#code=<60 秒有效的待确认凭证>
失败：?status=error&error=OAUTH_STATE_INVALID&intent=login&provider=github
```

**错误码**

以下业务码通过重定向地址的 `error` 查询参数返回，HTTP 跳转状态均为 `302`。

| 状态码 | 错误码 |
| --- | --- |
| 302 | `OAUTH_PROVIDER_DISABLED` |
| 302 | `OAUTH_STATE_INVALID` |
| 302 | `OAUTH_PROVIDER_DENIED` |
| 302 | `OAUTH_PROVIDER_ERROR` |
| 302 | `INTERNAL_ERROR` |

## POST /api/v1/auth/oauth/exchange

Web 校验发起标签页保存的 state 后，使用回调下发的登录待确认凭证换取双 JWT 会话；凭证约 60 秒有效、仅可消费一次。兑换在同一事务内复查回调时记录的身份绑定 ID 仍对应同一绑定记录、账号为启用的 C 端类型后签发会话；回调时未绑定的身份在兑换时必须仍未绑定，任何解绑、重绑或归属变化都会使凭证失效；未绑定身份此时才自动创建纯 OAuth C 端账号与身份绑定。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| code | string | body | ✅ | 回调地址片段中的登录待确认凭证 |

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
      "id": "3",
      "username": "user_7k2m9q4x1c",
      "nickname": "张三",
      "avatar_path": "",
      "account_type": "USER",
      "role": "USER",
      "status": "ACTIVE",
      "auth_methods": ["github"],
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
| 401 | `OAUTH_EXCHANGE_CODE_INVALID` |
| 403 | `ACCOUNT_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/oauth/{provider}/binding

已登录的 C 端账号发起第三方绑定授权，返回第三方授权地址；回调仅返回绑定待确认凭证，需由同一账号调用确认接口后才写库。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| provider | string | path | ✅ | 第三方提供方：`github`、`google`，必须已启用 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "authorize_url": "https://github.com/login/oauth/authorize?client_id=...&state=...&code_challenge=...&code_challenge_method=S256",
    "state": "<one-time-oauth-state>"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `ACCOUNT_DISABLED` |
| 403 | `FORBIDDEN` |
| 404 | `OAUTH_PROVIDER_DISABLED` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/auth/oauth/{provider}/binding/confirm

Web 校验发起标签页保存的 state 后确认第三方绑定；仅允许发起绑定的同一 C 端账号携带当前会话确认，后端核对待确认凭证用途、提供方与发起账号后写入绑定。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| provider | string | path | ✅ | 第三方提供方：`github`、`google`，必须已启用 |
| code | string | body | ✅ | 回调地址片段中的绑定待确认凭证 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "username": "alice",
    "nickname": "小爱",
    "avatar_path": "",
    "account_type": "USER",
    "role": "USER",
    "status": "ACTIVE",
    "auth_methods": ["password", "github"],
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
| 401 | `OAUTH_EXCHANGE_CODE_INVALID` |
| 403 | `ACCOUNT_DISABLED` |
| 403 | `FORBIDDEN` |
| 404 | `OAUTH_PROVIDER_DISABLED` |
| 409 | `OAUTH_IDENTITY_ALREADY_BOUND` |
| 409 | `OAUTH_PROVIDER_ALREADY_BOUND` |
| 500 | `INTERNAL_ERROR` |

## DELETE /api/v1/auth/oauth/{provider}/binding

解除当前 C 端账号指定提供方的第三方绑定；启用中的提供方绑定时必须至少保留一种当前可用登录方式（本地密码或已启用的第三方绑定），停用提供方的绑定仅用于清理且不计入可用方式；未绑定时幂等成功。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| provider | string | path | ✅ | 已绑定的第三方提供方：`github`、`google` |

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
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `ACCOUNT_DISABLED` |
| 409 | `LAST_AUTH_METHOD` |
| 500 | `INTERNAL_ERROR` |
