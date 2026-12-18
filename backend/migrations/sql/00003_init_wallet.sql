-- +goose Up
CREATE TABLE wallets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER NOT NULL UNIQUE,
    balance_cents INTEGER NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT
);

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

-- +goose Down
DROP TABLE IF EXISTS wallet_transactions;
DROP TABLE IF EXISTS wallets;
