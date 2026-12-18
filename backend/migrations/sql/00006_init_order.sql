-- +goose Up
CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL UNIQUE,
    account_id INTEGER NOT NULL,
    fulfillment_type TEXT NOT NULL,
    status TEXT NOT NULL,
    total_amount_cents INTEGER NOT NULL CHECK (total_amount_cents >= 0),
    item_count INTEGER NOT NULL CHECK (item_count > 0),
    recipient_name TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    delivery_building TEXT NOT NULL DEFAULT '',
    delivery_room TEXT NOT NULL DEFAULT '',
    pickup_code TEXT NOT NULL DEFAULT '',
    remark TEXT NOT NULL DEFAULT '',
    idempotency_key TEXT NOT NULL DEFAULT '',
    request_hash TEXT NOT NULL DEFAULT '',
    pay_idempotency_key TEXT NOT NULL DEFAULT '',
    pay_expires_at DATETIME NOT NULL,
    paid_at DATETIME,
    auto_complete_at DATETIME,
    completed_at DATETIME,
    cancelled_at DATETIME,
    cancel_actor TEXT NOT NULL DEFAULT '',
    cancel_reason TEXT NOT NULL DEFAULT '',
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    FOREIGN KEY (account_id) REFERENCES user_accounts (id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uk_orders_idempotency ON orders (account_id, idempotency_key) WHERE idempotency_key <> '';
CREATE UNIQUE INDEX uk_orders_pay_idempotency ON orders (account_id, pay_idempotency_key) WHERE pay_idempotency_key <> '';
CREATE INDEX idx_orders_account_id ON orders (account_id, id DESC);
CREATE INDEX idx_orders_status_id ON orders (status, id DESC);
CREATE INDEX idx_orders_status_pay_expires ON orders (status, pay_expires_at);
CREATE INDEX idx_orders_status_auto_complete ON orders (status, auto_complete_at);

CREATE TABLE order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    cover_path TEXT NOT NULL DEFAULT '',
    unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
    created_at DATETIME NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);

CREATE INDEX idx_order_items_order_id ON order_items (order_id, id ASC);
CREATE INDEX idx_order_items_cover_path ON order_items (cover_path) WHERE cover_path <> '';

-- +goose Down
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
