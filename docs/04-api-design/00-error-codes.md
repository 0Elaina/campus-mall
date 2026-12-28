# 全局业务码与统一响应

## 统一响应格式

所有接口统一返回以下 JSON 结构（`data` 与 `errors` 为空时省略，HTTP 状态码与对应 `ApiCode.HTTPStatus` 一致）：

```json
{
  "code": "SUCCESS",
  "message": "响应成功",
  "data": {},
  "errors": [
    {
      "field": "field_name",
      "message": "错误原因"
    }
  ]
}
```

## 公共业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 200 | `SUCCESS` | 响应成功 | 请求处理成功 |
| 400 | `BAD_REQUEST` | 请求格式错误 | JSON 语法/类型错误或请求体缺失 |
| 400 | `VALIDATION_ERROR` | 参数校验失败 | 字段校验未通过，明细见 `errors` |
| 401 | `UNAUTHORIZED` | 未登录或认证失效 | 未携带凭证或凭证无效 |
| 401 | `TOKEN_EXPIRED` | 登录凭证已过期 | Access Token 已过期，客户端可触发无感刷新 |
| 403 | `FORBIDDEN` | 无权限访问 | 已认证但无对应资源或角色权限 |
| 404 | `NOT_FOUND` | 资源不存在 | 路由或目标资源不存在 |
| 405 | `METHOD_NOT_ALLOWED` | 不支持的请求方法 | 请求路径存在但 HTTP 方法不被允许 |
| 409 | `CONFLICT` | 资源冲突 | 唯一性冲突或状态冲突 |
| 500 | `INTERNAL_ERROR` | 服务器内部错误 | 未预期的服务端内部异常 |

## 认证模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 401 | `INVALID_CREDENTIALS` | 用户名或密码错误 | 登录凭证错误或跨端账号登录 |
| 401 | `INVALID_REFRESH_TOKEN` | 刷新令牌无效或已失效 | Refresh Token 无效、过期、已吊销或已轮换 |
| 400 | `OAUTH_PROVIDER_DENIED` | 已取消第三方授权 | 提供方回调携带 `access_denied` |
| 400 | `OAUTH_STATE_INVALID` | 第三方授权已失效, 请重新发起登录 | 回调 state 不存在、已过期、已消费或与提供方不匹配 |
| 401 | `OAUTH_EXCHANGE_CODE_INVALID` | 登录交换码无效或已失效 | 一次性交换码不存在、已过期或已兑换 |
| 403 | `ACCOUNT_DISABLED` | 账号已被禁用 | 账号状态为 `DISABLED` |
| 404 | `OAUTH_PROVIDER_DISABLED` | 该第三方登录方式未启用 | 发起授权或绑定时提供方未启用或名称不受支持 |
| 409 | `USERNAME_ALREADY_EXISTS` | 用户名已存在 | 注册时用户名重复 |
| 502 | `OAUTH_PROVIDER_ERROR` | 第三方登录服务异常, 请稍后重试 | 授权码交换、用户信息请求或解析失败 |
| 503 | `OAUTH_FLOW_BUSY` | 第三方登录请求过多, 请稍后重试 | 进程内待处理授权或交换码达到容量上限 |

## 账号模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 400 | `INVALID_OLD_PASSWORD` | 原密码错误 | 自助修改密码时原密码校验不通过 |
| 400 | `PASSWORD_UNCHANGED` | 新密码不能与原密码相同 | 自助修改密码时新旧密码一致 |
| 404 | `ACCOUNT_NOT_FOUND` | 账号不存在 | 目标账号不存在或不属于可操作的 C 端账号 |
| 409 | `PASSWORD_NOT_CONFIGURED` | 该账号未设置本地密码, 不支持密码修改或重置 | 纯 OAuth 账号自助改密或后台重置密码 |
| 409 | `OAUTH_IDENTITY_ALREADY_BOUND` | 该第三方账号已绑定其他账号 | 已登录账号尝试绑定归属其他本地账号的第三方身份 |
| 409 | `OAUTH_PROVIDER_ALREADY_BOUND` | 当前账号已绑定该平台的另一个第三方账号, 请先解绑 | 同一本地账号重复绑定同一提供方的不同第三方身份 |
| 409 | `LAST_AUTH_METHOD` | 至少需要保留一种登录方式, 无法解绑最后一个登录方式 | 解绑后账号将没有任何可用登录方式 |

## 商品目录模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 404 | `CATEGORY_NOT_FOUND` | 商品分类不存在 | 目标商品分类不存在 |
| 409 | `CATEGORY_NAME_EXISTS` | 商品分类名称已存在 | 新增或修改分类时名称重复 |
| 409 | `CATEGORY_IN_USE` | 分类下存在商品, 无法删除 | 删除分类时其下仍有关联商品 |
| 404 | `PRODUCT_NOT_FOUND` | 商品不存在 | 目标商品不存在或对当前端不可见 |
| 409 | `INSUFFICIENT_STOCK` | 商品库存不足 | 扣减库存后将小于 0 |

## 钱包模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | 缺少幂等键请求头 Idempotency-Key | 充值或调账请求未携带 `Idempotency-Key` |
| 400 | `BALANCE_OVERFLOW` | 钱包余额超出上限 | 增加余额后超出 `int64` 存储上限 |
| 404 | `WALLET_NOT_FOUND` | 钱包不存在 | 目标钱包不存在 |
| 409 | `INSUFFICIENT_BALANCE` | 钱包余额不足 | 扣减余额时可用余额不足 |
| 409 | `IDEMPOTENCY_CONFLICT` | 幂等键冲突, 请求参数与历史记录不一致 | 相同幂等键复用但提交了不同的业务参数 |
| 409 | `DUPLICATE_BIZ_TX` | 该业务单据已存在对应账务流水 | 同一 `(biz_type, biz_no)` 重复发生不一致的资金操作 |
| 404 | `ORIGINAL_TX_NOT_FOUND` | 未找到对应的原支付流水 | 订单退款时缺少对应的 `ORDER_PAY` 原支付流水 |
| 409 | `REFUND_ACCOUNT_MISMATCH` | 退款账号与原支付账号不一致 | 退款目标账号与原支付账号不匹配 |
| 409 | `REFUND_AMOUNT_EXCEEDED` | 退款金额超出原支付金额 | 退款金额大于原订单实际支付金额 |

## 购物车模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 400 | `QUANTITY_LIMIT_EXCEEDED` | 单品购买数量超出上限 | 加购或修改后单品数量超过 99 |
| 404 | `CART_ITEM_NOT_FOUND` | 购物车中不存在该商品 | 操作的购物车商品不在当前用户购物车中 |
| 409 | `CART_LIMIT_EXCEEDED` | 购物车商品种类已达上限 | 购物车内商品种类已达 50 种上限 |

## 收货地址模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 404 | `ADDRESS_NOT_FOUND` | 收货地址不存在 | 目标收货地址不存在或不属于当前用户 |
| 409 | `ADDRESS_LIMIT_EXCEEDED` | 收货地址数量已达上限 | 当前用户收货地址已达 10 条上限 |

## 订单模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 400 | `ORDER_EMPTY_ITEMS` | 结算商品不能为空 | 购物车未勾选商品或直购商品列表为空 |
| 400 | `ORDER_IDEMPOTENCY_KEY_REQUIRED` | 缺少幂等键请求头 Idempotency-Key | 创建或支付订单未携带 `Idempotency-Key` |
| 404 | `ORDER_NOT_FOUND` | 订单不存在 | 目标订单不存在或不属于当前用户 |
| 409 | `ORDER_STATUS_INVALID` | 当前订单状态不支持该操作 | 支付、确认、完成或取消时订单状态不符合要求 |
| 409 | `ORDER_PAY_EXPIRED` | 订单已超过支付时限 | 支付时订单已超过 `pay_expires_at` 截止时间 |
| 409 | `ORDER_IDEMPOTENCY_CONFLICT` | 幂等键冲突, 请求参数与历史记录不一致 | 下单或支付幂等键复用冲突 |

## 店铺模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 409 | `STORE_CLOSED` | 当前店铺已打烊, 暂停接受新订单 | 店铺状态为 `CLOSED` 时拒绝创建新订单 |

## AI 模块业务码

| HTTP 状态码 | 业务码 (`code`) | 默认文案 (`message`) | 说明 |
| --- | --- | --- | --- |
| 503 | `AI_DISABLED` | AI 助手功能未启用 | `ai.enabled` 为 `false` 时调用对话接口 |
| 502 | `AI_UPSTREAM_ERROR` | AI 服务响应异常, 请稍后重试 | 上游 OpenAI 兼容模型请求或流式解析失败 |
