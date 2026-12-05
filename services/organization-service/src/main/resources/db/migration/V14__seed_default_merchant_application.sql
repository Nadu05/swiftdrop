-- =============================================================================
-- V14: Seed default approved merchant application (APP-2026-0812) for
--      the pre-seeded merchant account (merchant@swiftdrop.lk)
-- =============================================================================

INSERT INTO merchant_applications (
    application_code, applicant_user_id, applicant_email, business_name, legal_name,
    business_registration_number, category, contact_full_name, contact_designation,
    contact_email, contact_phone, street_address, city, district, postal_code,
    nearest_branch, expected_daily_volume, status, rejection_reason, review_notes,
    reviewed_by, reviewed_at, submitted_at, updated_at
)
SELECT
    'APP-2026-0812', 'seed-merchant-0812', 'merchant@swiftdrop.lk',
    'Ceylon Organic Tea Exports', 'Ceylon Organic Tea Exports (Pvt) Ltd',
    'PV-00812026', 'GROCERY_FOOD', 'Ceylon Organic Tea Exports', 'Operations Director',
    'merchant@swiftdrop.lk', '+94772345678',
    '142 Vauxhall Street, Slave Island', 'Colombo 02', 'Colombo', '00200',
    'Colombo Central Hub', '50-100 parcels/day', 'APPROVED', NULL,
    'Default approved merchant partner seeded for local testing.',
    'admin@swiftdrop.lk', TIMESTAMP '2026-11-01 12:00:00', TIMESTAMP '2026-11-01 10:00:00', TIMESTAMP '2026-11-01 12:00:00'
WHERE NOT EXISTS (
    SELECT 1 FROM merchant_applications
    WHERE application_code = 'APP-2026-0812'
       OR business_registration_number = 'PV-00812026'
);

INSERT INTO merchant_application_history (
    application_id, previous_status, new_status, action, actor_email, actor_user_id, reason, created_at
)
SELECT
    a.id, NULL, 'PENDING', 'SUBMITTED', 'merchant@swiftdrop.lk', 'seed-merchant-0812',
    'Initial merchant onboarding submission', TIMESTAMP '2026-11-01 10:00:00'
FROM merchant_applications a
WHERE a.application_code = 'APP-2026-0812'
  AND NOT EXISTS (
      SELECT 1 FROM merchant_application_history h
      WHERE h.application_id = a.id AND h.action = 'SUBMITTED'
  );

INSERT INTO merchant_application_history (
    application_id, previous_status, new_status, action, actor_email, actor_user_id, reason, created_at
)
SELECT
    a.id, 'PENDING', 'APPROVED', 'APPROVED', 'admin@swiftdrop.lk', 'admin-001',
    'Default approved merchant partner seeded for local testing.', TIMESTAMP '2026-11-01 12:00:00'
FROM merchant_applications a
WHERE a.application_code = 'APP-2026-0812'
  AND NOT EXISTS (
      SELECT 1 FROM merchant_application_history h
      WHERE h.application_id = a.id AND h.action = 'APPROVED'
  );
