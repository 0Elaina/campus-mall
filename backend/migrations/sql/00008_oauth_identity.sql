-- +goose Up
ALTER TABLE user_accounts ADD COLUMN password_hash_new TEXT;
UPDATE user_accounts SET password_hash_new = password_hash;
ALTER TABLE user_accounts DROP COLUMN password_hash;
ALTER TABLE user_accounts RENAME COLUMN password_hash_new TO password_hash;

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

-- +goose Down
-- 本迁移放宽 password_hash 为可空并新增第三方身份表，自动回滚可能丢失纯 OAuth 账号，必须明确失败而不是让 Goose 记录回退成功
CREATE TEMP TABLE oauth_migration_rollback_guard (
    reason TEXT NOT NULL CONSTRAINT irreversible_migration_00008 CHECK (reason = '')
);
INSERT INTO oauth_migration_rollback_guard (reason)
VALUES ('00008 包含不可逆的密码可空变更, 无法自动回滚');
