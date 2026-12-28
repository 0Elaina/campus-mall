-- +goose NO TRANSACTION
-- +goose Up
PRAGMA foreign_keys = OFF;

CREATE TABLE user_accounts_new (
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

INSERT INTO user_accounts_new (
    id, username, password_hash, nickname, avatar_path,
    account_type, role, status, created_at, updated_at
)
SELECT
    id, username, password_hash, nickname, avatar_path,
    account_type, role, status, created_at, updated_at
FROM user_accounts;

DROP TABLE user_accounts;
ALTER TABLE user_accounts_new RENAME TO user_accounts;
CREATE INDEX idx_user_accounts_account_type ON user_accounts (account_type);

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

PRAGMA foreign_key_check;
PRAGMA foreign_keys = ON;

-- +goose Down
-- 本迁移将 password_hash 放宽为可空并新增第三方身份绑定，自动回滚会丢失纯 OAuth 账号及其关联数据，因此不提供自动回滚
SELECT 1;
