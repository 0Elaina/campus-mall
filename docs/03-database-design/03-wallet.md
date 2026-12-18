# 钱包模块数据库设计

## wallets 表

存储 C 端用户 1:1 模拟代币账户的当前可用余额（单位：分）。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 钱包主键 |
| account_id | INTEGER | FK UNIQUE NOT NULL | 关联 `user_accounts.id`（`ON DELETE RESTRICT`），仅限 `USER` 账号 |
| balance_cents | INTEGER | NOT NULL DEFAULT 0 CHECK(>=0) | 当前可用余额（单位：分，100 = ¥1.00 = 1.00 代币） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_wallets_1 | 唯一 | account_id | 按账号精确查询钱包及保证单用户唯一钱包 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| 1:1 | user_accounts | wallets.account_id = user_accounts.id | 每个 C 端用户对应一个钱包账户 |
| 1:N | wallet_transactions | wallets.id = wallet_transactions.wallet_id | 一个钱包关联多条不可变账务流水 |

**建表 SQL**

```sql
CREATE TABLE wallets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL UNIQUE,
    balance_cents INTEGER NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT
);
```

## wallet_transactions 表

记录不可变的钱包资金变动明细，用于对账、审计及请求/业务单据幂等控制。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 流水主键 |
| tx_no | TEXT | UNIQUE NOT NULL | 全局唯一流水号（UUIDv7） |
| wallet_id | INTEGER | FK NOT NULL | 关联 `wallets.id`（`ON DELETE RESTRICT`） |
| account_id | INTEGER | FK NOT NULL | 关联 `user_accounts.id`（`ON DELETE RESTRICT`） |
| biz_type | TEXT | NOT NULL | 业务类型：`RECHARGE`（模拟充值）、`ORDER_PAY`（订单支付）、`ORDER_REFUND`（订单退款）、`MANUAL_ADJUST`（人工调账） |
| biz_no | TEXT | NOT NULL DEFAULT '' | 关联业务单号（如订单号），无关联业务单时为空串 |
| direction | TEXT | NOT NULL | 变动方向：`IN`（入账）、`OUT`（出账） |
| amount_cents | INTEGER | NOT NULL CHECK(>0) | 本次变动金额（正整数，单位：分） |
| balance_after_cents | INTEGER | NOT NULL CHECK(>=0) | 变动后的钱包余额快照（单位：分） |
| idempotency_key | TEXT | NOT NULL DEFAULT '' | 客户端传入的请求幂等键 |
| request_hash | TEXT | NOT NULL DEFAULT '' | 幂等请求关键参数 SHA-256 摘要，用于识别同键异参冲突 |
| operator_id | INTEGER | NOT NULL | 操作人账号 ID（自助为本人，人工调账为操作管理员） |
| remark | TEXT | NOT NULL DEFAULT '' | 变动备注或调账原因 |
| created_at | DATETIME | NOT NULL | 创建时间（UTC，不可变记录无 `updated_at`） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_wallet_transactions_1 | 唯一 | tx_no | 按流水号精确查询或审计单笔账务流水 |
| uk_wallet_tx_idempotency | 唯一部分 | account_id, biz_type, idempotency_key | 充值/调账按 `(account_id, biz_type, idempotency_key)` 查重与回放（仅 `idempotency_key <> ''`） |
| uk_wallet_tx_biz | 唯一部分 | biz_type, biz_no | 订单支付与退款按 `(biz_type, biz_no)` 防止同订单重复扣款或退款（仅 `biz_no <> ''`） |
| idx_wallet_tx_account_id | 普通 | account_id, id DESC | C 端查询个人流水与 B 端按用户筛选流水按时间倒序分页 |
| idx_wallet_tx_biz_type_id | 普通 | biz_type, id DESC | B 端按业务类型分页审计平台流水 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | wallets | wallet_transactions.wallet_id = wallets.id | 多条流水归属于同一个钱包 |
| N:1 | user_accounts | wallet_transactions.account_id = user_accounts.id | 冗余关联账号 ID 便于按账号直接检索流水 |

**建表 SQL**

```sql
CREATE TABLE wallet_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_no TEXT NOT NULL UNIQUE,
    wallet_id INTEGER NOT NULL,
    account_id INTEGER NOT NULL,
    biz_type TEXT NOT NULL,
    biz_no TEXT NOT NULL DEFAULT '',
    direction TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    balance_after_cents INTEGER NOT NULL CHECK (balance_after_cents >= 0),
    idempotency_key TEXT NOT NULL DEFAULT '',
    request_hash TEXT NOT NULL DEFAULT '',
    operator_id INTEGER NOT NULL,
    remark TEXT NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL,
    FOREIGN KEY (wallet_id) REFERENCES wallets (id) ON DELETE RESTRICT,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uk_wallet_tx_idempotency ON wallet_transactions (account_id, biz_type, idempotency_key) WHERE idempotency_key <> '';
CREATE UNIQUE INDEX uk_wallet_tx_biz ON wallet_transactions (biz_type, biz_no) WHERE biz_no <> '';
CREATE INDEX idx_wallet_tx_account_id ON wallet_transactions (account_id, id DESC);
CREATE INDEX idx_wallet_tx_biz_type_id ON wallet_transactions (biz_type, id DESC);
```
