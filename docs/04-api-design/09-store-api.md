# 店铺模块 API 设计

## GET /api/v1/store

公开查询店铺基础信息、营业状态、自提点地址与置顶公告（免鉴权）。

**请求参数**

无请求参数

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "name": "校园超市",
    "status": "OPEN",
    "business_hours": "08:00-23:00",
    "pickup_address": "学生活动中心一楼北侧",
    "contact_phone": "13800138000",
    "notice": "期末周延长营业至 24:00",
    "updated_at": "2026-12-19T09:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 500 | `INTERNAL_ERROR` |

## GET /api/v1/admin/store

B 端查询店铺基础信息、营业状态与置顶公告（底层复用 `GET /api/v1/store`）。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "name": "校园超市",
    "status": "OPEN",
    "business_hours": "08:00-23:00",
    "pickup_address": "学生活动中心一楼北侧",
    "contact_phone": "13800138000",
    "notice": "期末周延长营业至 24:00",
    "updated_at": "2026-12-19T09:00:00Z"
  }
}
```

**错误码**

| 状态码 | 错误码 |
| --- | --- |
| 401 | `UNAUTHORIZED` |
| 401 | `TOKEN_EXPIRED` |
| 403 | `FORBIDDEN` |
| 500 | `INTERNAL_ERROR` |

## PUT /api/v1/admin/store

B 端全量更新店铺基础信息、营业状态与置顶公告；`notice` 传空字符串即清除公告。

**请求参数**

| 字段 | 类型 | 位置(body/query/path/header) | 必填 | 说明（枚举须写全映射） |
| --- | --- | --- | --- | --- |
| Authorization | string | header | ✅ | B 端 `Bearer <access_token>`（需 `account_type = ADMIN`） |
| name | string | body | ✅ | 店铺名称，1~64 字符 |
| status | string | body | ✅ | 营业状态：`OPEN`（营业中）、`CLOSED`（已打烊，阻断创建新订单） |
| business_hours | string | body | ❌ | 营业时间文案，最多 64 字符 |
| pickup_address | string | body | ❌ | 自提点地址，最多 120 字符 |
| contact_phone | string | body | ❌ | 联系电话，最多 32 字符 |
| notice | string | body | ❌ | 置顶公告文案，最多 300 字符；传空字符串清除公告 |

**响应示例**

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {
    "name": "校园超市",
    "status": "CLOSED",
    "business_hours": "08:00-23:00",
    "pickup_address": "学生活动中心一楼北侧",
    "contact_phone": "13800138000",
    "notice": "盘点休业半天，明天正常营业",
    "updated_at": "2026-12-19T09:15:00Z"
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
