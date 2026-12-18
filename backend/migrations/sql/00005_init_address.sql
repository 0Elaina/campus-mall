-- +goose Up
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

-- +goose Down
DROP TABLE IF EXISTS user_addresses;
