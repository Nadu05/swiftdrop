-- =============================================================================
-- V5__add_merchant_order_batches.sql
-- Adds merchant bulk order batch support so a merchant can submit multiple
-- customer delivery orders from a single pickup location for single-courier
-- batch pickup, while keeping every delivery order independently trackable.
-- =============================================================================

CREATE TABLE IF NOT EXISTS merchant_order_batches (
    id                          BIGSERIAL PRIMARY KEY,
    batch_code                  VARCHAR(40) NOT NULL UNIQUE,
    merchant_organization_id    VARCHAR(100) NOT NULL,
    created_by_user_id          VARCHAR(100),
    created_by_email            VARCHAR(255),
    batch_label                 VARCHAR(160),
    pickup_method               VARCHAR(30) NOT NULL DEFAULT 'COURIER_PICKUP',
    pickup_address              VARCHAR(500) NOT NULL,
    pickup_city                 VARCHAR(120),
    pickup_postal_code          VARCHAR(30),
    pickup_contact_name         VARCHAR(200) NOT NULL,
    pickup_contact_phone        VARCHAR(50) NOT NULL,
    pickup_contact_email        VARCHAR(255),
    origin_branch_id            BIGINT NOT NULL,
    origin_branch_code          VARCHAR(50) NOT NULL,
    origin_branch_name          VARCHAR(200) NOT NULL,
    total_orders                INTEGER NOT NULL DEFAULT 0,
    total_weight_kg             NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total_delivery_fee          NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_cod_amount            NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    currency                    VARCHAR(10) NOT NULL DEFAULT 'LKR',
    notes                       VARCHAR(1000),
    created_at                  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_merchant_order_batches_org ON merchant_order_batches(merchant_organization_id);
CREATE INDEX IF NOT EXISTS idx_merchant_order_batches_code ON merchant_order_batches(batch_code);

ALTER TABLE delivery_orders ADD COLUMN IF NOT EXISTS batch_id BIGINT;
ALTER TABLE delivery_orders ADD COLUMN IF NOT EXISTS batch_code VARCHAR(40);

CREATE INDEX IF NOT EXISTS idx_delivery_orders_batch_code ON delivery_orders(batch_code);
