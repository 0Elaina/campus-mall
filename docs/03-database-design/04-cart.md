# 购物车模块数据库设计

## cart_items 表

存储 C 端用户购物车中的加购商品、数量与勾选状态（同用户同商品单行合并）。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 购物车条目主键 |
| account_id | INTEGER | FK NOT NULL | 关联 `user_accounts.id`（`ON DELETE CASCADE`），仅限 `USER` 账号 |
| product_id | INTEGER | FK NOT NULL | 关联 `products.id`（`ON DELETE RESTRICT`） |
| quantity | INTEGER | NOT NULL CHECK(>0) | 加购数量（正整数，业务上限 99） |
| selected | INTEGER | NOT NULL DEFAULT 1 CHECK(0/1) | 是否勾选结算：`1`（已勾选）、`0`（未勾选） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_cart_items_1 | 唯一 | account_id, product_id | 保证同一账号下同一商品只存在一条记录，用于加购合并与按 `product_id` 精确修改/删除 |
| idx_cart_items_account_id | 普通 | account_id, id DESC | 按账号查询购物车列表并按加购顺序倒序排列 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | user_accounts | cart_items.account_id = user_accounts.id | 多条购物车条目归属于单个 C 端账号 |
| N:1 | products | cart_items.product_id = products.id | 购物车条目关联商品，用于实时获取最新价格、库存与在售状态 |

**建表 SQL**

```sql
CREATE TABLE cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    selected INTEGER NOT NULL DEFAULT 1 CHECK (selected IN (0, 1)),
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    UNIQUE (account_id, product_id),
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);

CREATE INDEX idx_cart_items_account_id ON cart_items (account_id, id DESC);
```
