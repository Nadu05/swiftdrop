-- =============================================================================
-- V6__add_pickup_batch_fields.sql
-- Links multiple merchant PickupTasks and CourierAssignments under a shared
-- batch_code so a dispatcher can assign one courier to pick up all parcels
-- in a merchant bulk batch in a single stop.
-- =============================================================================

ALTER TABLE pickup_tasks ADD COLUMN IF NOT EXISTS batch_id VARCHAR(64);
ALTER TABLE pickup_tasks ADD COLUMN IF NOT EXISTS batch_code VARCHAR(40);
ALTER TABLE courier_assignments ADD COLUMN IF NOT EXISTS batch_code VARCHAR(40);

CREATE INDEX IF NOT EXISTS idx_pickup_tasks_batch_code ON pickup_tasks(batch_code);
CREATE INDEX IF NOT EXISTS idx_courier_assignments_batch_code ON courier_assignments(batch_code);
