# 订单模块数据库设计

## orders 表

存储 C 端用户的校园超市订单主记录、收货/自提信息快照、流转状态与时间线。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 订单主键 |
| order_no | TEXT | UNIQUE NOT NULL | 全局唯一订单号（UUIDv7） |
| account_id | INTEGER | FK NOT NULL | 下单用户 ID，关联 `user_accounts.id`（`ON DELETE RESTRICT`） |
| fulfillment_type | TEXT | NOT NULL | 履约方式：`DELIVERY`（宿舍配送）、`PICKUP`（到店自提） |
| status | TEXT | NOT NULL | 订单状态：`PENDING_PAYMENT`（待支付）、`PAID`（已支付/履约中）、`COMPLETED`（已完成）、`CANCELLED`（已取消） |
| total_amount_cents | INTEGER | NOT NULL CHECK(>=0) | 订单总金额（单位：分，100 = ¥1.00 = 1.00 代币） |
| item_count | INTEGER | NOT NULL CHECK(>0) | 订单商品总件数 |
| recipient_name | TEXT | NOT NULL | 收货人或自提联系人姓名快照 |
| recipient_phone | TEXT | NOT NULL | 收货人或自提联系人手机号快照 |
| delivery_building | TEXT | NOT NULL DEFAULT '' | 宿舍楼栋快照（仅 `DELIVERY` 填充） |
| delivery_room | TEXT | NOT NULL DEFAULT '' | 宿舍门牌快照（仅 `DELIVERY` 填充） |
| pickup_code | TEXT | NOT NULL DEFAULT '' | 6 位自提取货码（仅 `PICKUP` 填充） |
| remark | TEXT | NOT NULL DEFAULT '' | 买家备注，最多 120 字符 |
| idempotency_key | TEXT | NOT NULL DEFAULT '' | 下单请求幂等键 |
| request_hash | TEXT | NOT NULL DEFAULT '' | 下单参数 SHA-256 摘要，用于识别同键异参冲突 |
| pay_idempotency_key | TEXT | NOT NULL DEFAULT '' | 支付成功时记录的请求幂等键，用于零元订单及后续流转状态重试回放 |
| pay_expires_at | DATETIME | NOT NULL | 支付截止时间（UTC） |
| paid_at | DATETIME | NULL | 支付成功时间（UTC） |
| auto_complete_at | DATETIME | NULL | 自动完成时间阈值（UTC） |
| completed_at | DATETIME | NULL | 订单完成时间（UTC） |
| cancelled_at | DATETIME | NULL | 订单取消时间（UTC） |
| cancel_actor | TEXT | NOT NULL DEFAULT '' | 取消发起方：`BUYER`（买家）、`MERCHANT`（商家）、`SYSTEM`（系统超时） |
| cancel_reason | TEXT | NOT NULL DEFAULT '' | 取消原因 |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_orders_1 | 唯一 | order_no | 按订单号精确查询、支付、确认、取消及与钱包流水 `biz_no` 关联 |
| uk_orders_idempotency | 唯一部分 | account_id, idempotency_key | 下单接口按 `(account_id, idempotency_key)` 幂等防重与结果回放（仅 `idempotency_key <> ''`） |
| uk_orders_pay_idempotency | 唯一部分 | account_id, pay_idempotency_key | 防止同账号使用同一支付幂等键跨单重复支付（含零元订单，仅 `pay_idempotency_key <> ''`） |
| idx_orders_account_id | 普通 | account_id, id DESC | C 端分页查询个人历史订单 |
| idx_orders_status_id | 普通 | status, id DESC | B 端按状态分页筛选全平台订单 |
| idx_orders_status_pay_expires | 普通 | status, pay_expires_at | 后台定时任务扫描待支付且超时的订单 |
| idx_orders_status_auto_complete | 普通 | status, auto_complete_at | 后台定时任务扫描已支付且到期自动完结的订单 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | user_accounts | orders.account_id = user_accounts.id | 多笔订单归属于单个 C 端账号 |
| 1:N | order_items | orders.id = order_items.order_id | 一笔订单包含一条或多条不可变商品明细快照 |

**建表 SQL**

```sql
CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL UNIQUE,
    account_id INTEGER NOT NULL,
    fulfillment_type TEXT NOT NULL,
    status TEXT NOT NULL,
    total_amount_cents INTEGER NOT NULL CHECK (total_amount_cents >= 0),
    item_count INTEGER NOT NULL CHECK (item_count > 0),
    recipient_name TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    delivery_building TEXT NOT NULL DEFAULT '',
    delivery_room TEXT NOT NULL DEFAULT '',
    pickup_code TEXT NOT NULL DEFAULT '',
    remark TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL DEFAULT '',
    request_hash TEXT NOT NULL DEFAULT '',
    pay_idempotency_key TEXT NOT NULL DEFAULT '',
    pay_expires_at DATETIME NOT NULL,
    paid_at DATETIME,
    auto_complete_at DATETIME,
    completed_at DATETIME,
    cancelled_at DATETIME,
    cancel_actor TEXT NOT NULL DEFAULT '',
    cancel_reason TEXT NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uk_orders_idempotency ON orders (account_id, idempotency_key) WHERE idempotency_key <> '';
CREATE UNIQUE INDEX uk_orders_pay_idempotency ON orders (account_id, pay_idempotency_key) WHERE pay_idempotency_key <> '';
CREATE INDEX idx_orders_account_id ON orders (account_id, id DESC);
CREATE INDEX idx_orders_status_id ON orders (status, id DESC);
CREATE INDEX idx_orders_status_pay_expires ON orders (status, pay_expires_at);
CREATE INDEX idx_orders_status_auto_complete ON orders (status, auto_complete_at);
```

## order_items 表

存储下单瞬间固化的商品名称、封面、单价、购买数量与小计快照。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 订单明细主键 |
| order_id | INTEGER | FK NOT NULL | 关联 `orders.id`（`ON DELETE CASCADE`） |
| product_id | INTEGER | FK NOT NULL | 关联 `products.id`（`ON DELETE RESTRICT`） |
| product_name | TEXT | NOT NULL | 下单时商品名称快照 |
| cover_path | TEXT | NOT NULL DEFAULT '' | 下单时商品主图相对路径快照 |
| unit_price_cents | INTEGER | NOT NULL CHECK(>=0) | 下单时商品单价快照（单位：分） |
| quantity | INTEGER | NOT NULL CHECK(>0) | 购买数量 |
| subtotal_cents | INTEGER | NOT NULL CHECK(>=0) | 明细小计（`unit_price_cents * quantity`，单位：分） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| idx_order_items_order_id | 普通 | order_id, id ASC | 订单详情与订单分页列表批量回查关联商品明细 |
| idx_order_items_cover_path | 普通部分 | cover_path | 商品更换封面清理旧文件前判断历史订单快照引用（仅 `cover_path <> ''`） |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | orders | order_items.order_id = orders.id | 多条明细归属于同一笔订单，订单删除时级联清理 |
| N:1 | products | order_items.product_id = products.id | 关联商品用于回溯与库存/销量联动 |

**建表 SQL**

```sql
CREATE TABLE order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    cover_path TEXT NOT NULL DEFAULT '',
    unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
    created_at DATETIME NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);

CREATE INDEX idx_order_items_order_id ON order_items (order_id, id ASC);
CREATE INDEX idx_order_items_cover_path ON order_items (cover_path) WHERE cover_path <> '';
```
