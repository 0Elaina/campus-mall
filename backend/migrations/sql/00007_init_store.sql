-- +goose Up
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

-- +goose Down
DROP TABLE IF EXISTS store_settings;
