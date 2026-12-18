# 钱包模块 API 设计

## GET /api/v1/wallet

C 端查询当前登录用户的模拟代币钱包余额（首次访问按需自动初始化 0 余额钱包）。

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
    "id": "1",
    "account_id": "2",
    "balance_cents": 5000,
    "updated_at": "2026-12-18T12:00:00Z"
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

## POST /api/v1/wallet/recharges

C 端发起 1:1 模拟代币充值并立即入账；强制 `Idempotency-Key` 防重，同键同参回放原流水与最新余额。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| Idempotency-Key | string | header | ✅ | 幂等键，1~64 位可见 ASCII 字符 |
| amount_cents | int64 | body | ✅ | 充值金额（分），范围 `1 ~ 100000` |
| remark | string | body | ❌ | 备注，最多 120 字符，留空默认 `"模拟充值"` |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "wallet": {
      "id": "1",
      "account_id": "2",
      "balance_cents": 5000,
      "updated_at": "2026-12-18T12:05:00Z"
    },
    "transaction": {
      "id": "1",
      "tx_no": "019b1234-5678-7000-8000-000000000001",
      "wallet_id": "1",
      "account_id": "2",
      "biz_type": "RECHARGE",
      "biz_no": "",
      "direction": "IN",
      "amount_cents": 5000,
      "balance_after_cents": 5000,
      "operator_id": "2",
      "remark": "模拟充值",
      "created_at": "2026-12-18T12:05:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` |
| 400 | `BALANCE_OVERFLOW` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 403 | `ACCOUNT_DISABLED` |
| 409 | `IDEMPOTENCY_CONFLICT` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/wallet/transactions

C 端分页查询当前登录用户的不可变账务流水，按流水 ID 倒序返回。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | C 端 `Bearer <access_token>`（需 `account_type = USER`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| biz_type | string | query | ❌ | 业务类型：`RECHARGE`、`ORDER_PAY`、`ORDER_REFUND`、`MANUAL_ADJUST` |
| direction | string | query | ❌ | 资金方向：`IN`（入账）、`OUT`（出账） |
| tx_no | string | query | ❌ | 精确匹配流水号 |
| biz_no | string | query | ❌ | 精确匹配关联业务单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "1",
        "tx_no": "019b1234-5678-7000-8000-000000000001",
        "wallet_id": "1",
        "account_id": "2",
        "biz_type": "RECHARGE",
        "biz_no": "",
        "direction": "IN",
        "amount_cents": 5000,
        "balance_after_cents": 5000,
        "operator_id": "2",
        "remark": "模拟充值",
        "created_at": "2026-12-18T12:05:00Z"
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

## GET /api/v1/admin/wallets/:account_id

B 端查询指定 C 端账号的模拟代币钱包余额（首次查询按需初始化 0 余额钱包）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| account_id | string | path | ✅ | 目标 C 端账号 ID |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "id": "1",
    "account_id": "2",
    "balance_cents": 5000,
    "updated_at": "2026-12-18T12:05:00Z"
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
| 404 | `ACCOUNT_NOT_FOUND` |
| 500 | `INTERNAL_ERROR` |

## POST /api/v1/admin/wallets/:account_id/adjust

B 端对指定 C 端账号执行人工调账（支持正数加款与负数扣减），强制 `Idempotency-Key` 防重并记录调账原因。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| Idempotency-Key | string | header | ✅ | 幂等键，1~64 位可见 ASCII 字符 |
| account_id | string | path | ✅ | 目标 C 端账号 ID |
| delta_cents | int64 | body | ✅ | 调账增量（分），不可为 `0`（正数入账、负数扣减） |
| remark | string | body | ✅ | 调账原因，1~120 字符 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "wallet": {
      "id": "1",
      "account_id": "2",
      "balance_cents": 4500,
      "updated_at": "2026-12-18T12:10:00Z"
    },
    "transaction": {
      "id": "2",
      "tx_no": "019b1234-5678-7000-8000-000000000002",
      "wallet_id": "1",
      "account_id": "2",
      "biz_type": "MANUAL_ADJUST",
      "biz_no": "",
      "direction": "OUT",
      "amount_cents": 500,
      "balance_after_cents": 4500,
      "operator_id": "1",
      "remark": "线下活动奖品错发核减",
      "created_at": "2026-12-18T12:10:00Z"
    }
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 400 | `BAD_REQUEST` |
| 400 | `VALIDATION_ERROR` |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` |
| 400 | `BALANCE_OVERFLOW` |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `ACCOUNT_NOT_FOUND` |
| 409 | `INSUFFICIENT_BALANCE` |
| 409 | `IDEMPOTENCY_CONFLICT` |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/wallet-transactions

B 端分页审计全平台账务流水，支持按账号、业务类型、方向、流水号与业务单号筛选。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| page | int | query | ❌ | 页码，默认 `1` |
| page_size | int | query | ❌ | 每页条数，默认 `20`，上限 `100` |
| account_id | string | query | ❌ | 目标 C 端账号 ID |
| biz_type | string | query | ❌ | 业务类型：`RECHARGE`、`ORDER_PAY`、`ORDER_REFUND`、`MANUAL_ADJUST` |
| direction | string | query | ❌ | 资金方向：`IN`（入账）、`OUT`（出账） |
| tx_no | string | query | ❌ | 精确匹配流水号 |
| biz_no | string | query | ❌ | 精确匹配关联业务单号 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "items": [
      {
        "id": "2",
        "tx_no": "019b1234-5678-7000-8000-000000000002",
        "wallet_id": "1",
        "account_id": "2",
        "biz_type": "MANUAL_ADJUST",
        "biz_no": "",
        "direction": "OUT",
        "amount_cents": 500,
        "balance_after_cents": 4500,
        "operator_id": "1",
        "remark": "线下活动奖品错发核减",
        "created_at": "2026-12-18T12:10:00Z"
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
