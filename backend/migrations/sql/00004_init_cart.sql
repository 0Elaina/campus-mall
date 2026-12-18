-- +goose Up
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

-- +goose Down
DROP TABLE IF EXISTS cart_items;
