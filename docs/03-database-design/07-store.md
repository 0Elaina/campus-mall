# 店铺模块数据库设计

## store_settings 表

存储单店校园超市的基础信息、营业状态、自提点、联系电话与单条置顶公告（固定单行 `id = 1`）。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK CHECK(id=1) | 固定单行主键，取值恒为 `1` |
| name | TEXT | NOT NULL | 店铺名称 |
| status | TEXT | NOT NULL | 营业状态：`OPEN`（营业中）、`CLOSED`（已打烊，阻断创建新订单） |
| business_hours | TEXT | NOT NULL DEFAULT '' | 营业时间文案（例如 `08:00-23:00`） |
| pickup_address | TEXT | NOT NULL DEFAULT '' | 到店自提点地址文案 |
| contact_phone | TEXT | NOT NULL DEFAULT '' | 店铺联系电话（支持手机号或座机，允许留空） |
| notice | TEXT | NOT NULL DEFAULT '' | 置顶公告文案（空字符串表示无公告） |
| updated_at | DATETIME | NOT NULL | 最近更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| PRIMARY KEY | 主键 | id | 单行表固定按 `id = 1` 读写店铺信息及下单事务校验营业状态 |

**关系**

无外键关联；订单创建事务通过应用层只读校验营业状态，不建立外键约束。

**建表 SQL**

```sql
CREATE TABLE store_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    status TEXT NOT NULL,
    business_hours TEXT NOT NULL DEFAULT '',
    pickup_address TEXT NOT NULL DEFAULT '',
    contact_phone TEXT NOT NULL DEFAULT '',
    notice TEXT NOT NULL DEFAULT '',
    updated_at DATETIME NOT NULL
);

INSERT INTO store_settings (id, name, status, business_hours, pickup_address, contact_phone, notice, updated_at)
VALUES (1, '校园超市', 'OPEN', '08:00-23:00', '', '', '', datetime('now'));
```
