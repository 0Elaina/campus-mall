# 收货地址模块数据库设计

## user_addresses 表

存储 C 端用户的校园收货地址簿（楼栋、宿舍门牌及默认地址标记）。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 地址主键 |
| account_id | INTEGER | FK NOT NULL | 关联 `user_accounts.id`（`ON DELETE CASCADE`），仅限 `USER` 账号 |
| recipient_name | TEXT | NOT NULL | 收货人姓名，1~32 字符 |
| phone | TEXT | NOT NULL | 11 位中国大陆手机号码 |
| building | TEXT | NOT NULL | 宿舍楼栋/校园区域，1~64 字符 |
| room | TEXT | NOT NULL | 宿舍号/门牌号，1~32 字符 |
| is_default | INTEGER | NOT NULL DEFAULT 0 CHECK(0/1) | 是否默认地址：`1`（默认）、`0`（非默认） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| uk_user_addresses_default | 唯一部分 | account_id | 保证同一账号下至多只有一条 `is_default = 1` 的默认地址 |
| idx_user_addresses_account_default | 普通 | account_id, is_default DESC, id DESC | 按账号查询地址列表时默认地址置顶、其余按新增倒序排列 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | user_accounts | user_addresses.account_id = user_accounts.id | 多条收货地址归属于单个 C 端账号（每账号上限 10 条） |

**建表 SQL**

```sql
CREATE TABLE user_addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    recipient_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    building TEXT NOT NULL,
    room TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uk_user_addresses_default ON user_addresses (account_id) WHERE is_default = 1;
CREATE INDEX idx_user_addresses_account_default ON user_addresses (account_id, is_default DESC, id DESC);
```
