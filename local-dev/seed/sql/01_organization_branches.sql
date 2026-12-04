-- =============================================================================
-- SwiftDrop Development Seed: 01 - Organization Branches (swiftdrop_organization)
-- Idempotent (ON CONFLICT (code) DO NOTHING). Safe to re-run; never deletes data.
-- =============================================================================

INSERT INTO branches (
    code, name, address_line1, address_line2, city, phone, email,
    latitude, longitude, status, postal_code, created_at, updated_at
) VALUES
    (
        'CMB-CENTRAL', 'Colombo Central Hub', '45 D.R. Wijewardena Mawatha', 'Colombo 10',
        'Colombo', '+94 11 234 5678', 'colombo.hub@swiftdrop.lk',
        6.9271, 79.8612, 'ACTIVE', '01000',
        CURRENT_TIMESTAMP - INTERVAL '90 days', CURRENT_TIMESTAMP
    ),
    (
        'KDY-MAIN', 'Kandy Regional Hub', '118 Peradeniya Road', 'Near Goods Shed',
        'Kandy', '+94 81 223 4455', 'kandy.hub@swiftdrop.lk',
        7.2906, 80.6337, 'ACTIVE', '20000',
        CURRENT_TIMESTAMP - INTERVAL '85 days', CURRENT_TIMESTAMP
    ),
    (
        'GAL-MAIN', 'Galle Southern Hub', '72 Wakwella Road', 'Galle Town',
        'Galle', '+94 91 224 7788', 'galle.hub@swiftdrop.lk',
        6.0535, 80.2210, 'ACTIVE', '80000',
        CURRENT_TIMESTAMP - INTERVAL '80 days', CURRENT_TIMESTAMP
    ),
    (
        'NEG-HUB', 'Negombo Coastal Hub', '214 Chilaw Road', 'Periyamulla',
        'Negombo', '+94 31 222 6190', 'negombo.hub@swiftdrop.lk',
        7.2008, 79.8737, 'ACTIVE', '11500',
        CURRENT_TIMESTAMP - INTERVAL '60 days', CURRENT_TIMESTAMP
    ),
    (
        'KUR-HUB', 'Kurunegala North-West Hub', '88 Colombo Road', 'Wehera',
        'Kurunegala', '+94 37 222 8410', 'kurunegala.hub@swiftdrop.lk',
        7.4863, 80.3623, 'ACTIVE', '60000',
        CURRENT_TIMESTAMP - INTERVAL '45 days', CURRENT_TIMESTAMP
    )
ON CONFLICT (code) DO NOTHING;
