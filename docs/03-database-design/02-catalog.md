# 商品目录模块数据库设计

## categories 表

存储校园超市的单级商品分类及其排序与启用状态。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 分类主键 |
| name | TEXT | UNIQUE NOT NULL | 分类名称，1~32 字符 |
| sort_order | INTEGER | NOT NULL DEFAULT 0 | 排序值，数值越小越靠前 |
| status | TEXT | NOT NULL DEFAULT 'ACTIVE' | 分类状态：`ACTIVE`（启用）、`DISABLED`（禁用） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_categories_1 | 唯一 | name | 防止重名分类及名称唯一性约束 |
| idx_categories_status_sort | 普通 | status, sort_order, id | C 端查询启用分类并按 `sort_order ASC, id ASC` 排序 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| 1:N | products | categories.id = products.category_id | 一个分类下可包含多个商品，存在关联商品时禁止删除分类 |

**建表 SQL**

```sql
CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
);

CREATE INDEX idx_categories_status_sort ON categories (status, sort_order, id);
```

## products 表

存储校园超市单规格标品商品的基础信息、主图相对路径、价格（分）、库存、销量与上架状态。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 商品主键 |
| category_id | INTEGER | FK NOT NULL | 关联 `categories.id`（`ON DELETE RESTRICT`） |
| name | TEXT | NOT NULL | 商品名称，1~80 字符 |
| description | TEXT | NOT NULL DEFAULT '' | 商品简介，最多 500 字符 |
| cover_path | TEXT | NOT NULL DEFAULT '' | 商品主图相对路径（如 `/uploads/products/...`） |
| price_cents | INTEGER | NOT NULL CHECK(>=0) | 单价（单位：分，100 = ¥1.00 = 1.00 代币） |
| stock | INTEGER | NOT NULL DEFAULT 0 CHECK(>=0) | 当前可用库存 |
| sales_count | INTEGER | NOT NULL DEFAULT 0 CHECK(>=0) | 累计销量 |
| status | TEXT | NOT NULL DEFAULT 'ON_SALE' | 上架状态：`ON_SALE`（在售）、`OFF_SALE`（下架） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| idx_products_category_status | 普通 | category_id, status | 按分类筛选在售/全量商品以及删除分类前检查是否有关联商品 |
| idx_products_status_id | 普通 | status, id DESC | C 端与 B 端按状态分页并按最新（`id DESC`）排序浏览商品 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | categories | products.category_id = categories.id | 每个商品归属于一个分类，受外键 `ON DELETE RESTRICT` 保护 |

**建表 SQL**

```sql
CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cover_path TEXT NOT NULL DEFAULT '',
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    sales_count INTEGER NOT NULL DEFAULT 0 CHECK (sales_count >= 0),
    status TEXT NOT NULL DEFAULT 'ON_SALE',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT
);

CREATE INDEX idx_products_category_status ON products (category_id, status);
CREATE INDEX idx_products_status_id ON products (status, id DESC);
```
