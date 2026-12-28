# 认证模块数据库设计

## user_accounts 表

存储 C 端与 B 端的登录账号、角色归属与基础展示信息。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 账号主键 |
| username | TEXT | UNIQUE NOT NULL | 登录用户名，4~32 位 ASCII 字母/数字/常见符号 |
| password_hash | TEXT | NULL | bcrypt 密码哈希；`NULL` 表示未设置本地密码（纯 OAuth 账号） |
| nickname | TEXT | NOT NULL | 显示昵称，默认同用户名 |
| avatar_path | TEXT | NOT NULL DEFAULT '' | 头像相对路径（如 `/uploads/avatars/...`） |
| account_type | TEXT | NOT NULL | 所属端类型：`USER`（C 端）、`ADMIN`（B 端） |
| role | TEXT | NOT NULL | 所属端互斥单角色：初始 `USER` / `ADMIN` |
| status | TEXT | NOT NULL DEFAULT 'ACTIVE' | 账号状态：`ACTIVE`（启用）、`DISABLED`（禁用） |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_user_accounts_1 | 唯一 | username | 登录按用户名精确查询及注册唯一性约束 |
| idx_user_accounts_account_type | 普通 | account_type | 启动时按端类型检查是否已存在初始账号及后续按端筛选账号 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| 1:N | auth_sessions | user_accounts.id = auth_sessions.account_id | 一个账号可同时在 Web、桌面、移动端保持多个有效会话 |
| 1:N | account_identities | user_accounts.id = account_identities.account_id | 一个账号可绑定 GitHub / Google 等第三方身份，账号删除时级联清理 |

**建表 SQL**

```sql
CREATE TABLE user_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    nickname TEXT NOT NULL,
    avatar_path TEXT NOT NULL DEFAULT '',
    account_type TEXT NOT NULL,
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
);

CREATE INDEX idx_user_accounts_account_type ON user_accounts (account_type);
```

## auth_sessions 表

记录有效及已吊销的刷新令牌会话状态，仅持久化 Refresh JWT 的 `jti`，不存令牌明文或摘要。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 会话主键 |
| account_id | INTEGER | FK NOT NULL | 关联 `user_accounts.id`（`ON DELETE CASCADE`） |
| refresh_token_id | TEXT | UNIQUE NOT NULL | Refresh JWT 的 `jti`（UUIDv7） |
| expires_at | DATETIME | NOT NULL | 会话过期时间（UTC） |
| revoked_at | DATETIME | NULL | 吊销时间（UTC）；`NULL` 表示未吊销 |
| created_at | DATETIME | NOT NULL | 创建时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| sqlite_autoindex_auth_sessions_1 | 唯一 | refresh_token_id | 刷新令牌轮换与登出吊销时按 `jti` 精确匹配 |
| idx_auth_sessions_account_id | 普通 | account_id | 按账号查询或批量吊销该账号下全部会话 |
| idx_auth_sessions_expires_at | 普通 | expires_at | 后台定时任务按过期时间批量清理失效会话 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | user_accounts | auth_sessions.account_id = user_accounts.id | 多条跨端会话归属于单个账号，账号删除时级联清理 |

**建表 SQL**

```sql
CREATE TABLE auth_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    refresh_token_id TEXT NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE CASCADE
);

CREATE INDEX idx_auth_sessions_account_id ON auth_sessions (account_id);
CREATE INDEX idx_auth_sessions_expires_at ON auth_sessions (expires_at);
```

## account_identities 表

记录第三方 OAuth 身份与本地账号的显式绑定关系，不保存邮箱、头像或第三方访问令牌。

**字段**

| 字段名 | 类型 | 约束(PK/FK/UNIQUE/NOT NULL/DEFAULT) | 说明（枚举须写全映射） |
| --- | --- | --- | --- |
| id | INTEGER | PK AUTOINCREMENT | 绑定记录主键 |
| account_id | INTEGER | FK NOT NULL | 关联 `user_accounts.id`（`ON DELETE CASCADE`） |
| provider | TEXT | NOT NULL | 第三方提供方：`github`、`google` |
| provider_user_id | TEXT | NOT NULL | 提供方不可变用户标识：GitHub 数字用户 ID 字符串、Google `sub` |
| created_at | DATETIME | NOT NULL | 绑定时间（UTC） |
| updated_at | DATETIME | NOT NULL | 更新时间（UTC） |

**索引**

| 索引名 | 类型 | 字段 | 理由（必须说明具体查询场景） |
| --- | --- | --- | --- |
| uk_account_identities_provider_subject | 唯一 | provider, provider_user_id | OAuth 回调按提供方与不可变用户 ID 查找绑定账号，并保证一个第三方身份全局只能绑定一个本地账号 |
| uk_account_identities_account_provider | 唯一 | account_id, provider | 按账号查询已绑定提供方以装配 `auth_methods`、发起绑定前校验同平台占用，并保证同一账号同一提供方至多一条绑定 |

**关系**

| 关系 | 目标表 | 关联字段 | 说明 |
| --- | --- | --- | --- |
| N:1 | user_accounts | account_identities.account_id = user_accounts.id | 多条第三方身份归属于单个账号，账号删除时级联清理绑定 |

**建表 SQL**

```sql
CREATE TABLE account_identities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL,
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX uk_account_identities_provider_subject
    ON account_identities (provider, provider_user_id);
CREATE UNIQUE INDEX uk_account_identities_account_provider
    ON account_identities (account_id, provider);
```
