-- =============================================================================
-- SwiftDrop Development Seed: 02 - Orders, Parcels, Tracking & Payments (swiftdrop_order)
-- Idempotent (ON CONFLICT (tracking_number) DO NOTHING / WHERE NOT EXISTS).
-- Uses deterministic tracking numbers SD-SEED-2001 .. SD-SEED-2016 and relative
-- timestamps across the last 25 days to support dashboard & analytics date filters.
-- =============================================================================

INSERT INTO delivery_orders (
    id, tracking_number, order_source_type, customer_user_id, customer_email, merchant_organization_id,
    pickup_method,
    pickup_address, pickup_city, pickup_postal_code, pickup_latitude, pickup_longitude,
    pickup_contact_name, pickup_contact_phone, pickup_contact_email,
    dropoff_address, dropoff_city, dropoff_postal_code, destination_latitude, destination_longitude,
    dropoff_contact_name, dropoff_contact_phone, dropoff_contact_email,
    origin_branch_id, origin_branch_code, origin_branch_name,
    destination_branch_id, destination_branch_code, destination_branch_name,
    same_branch, distance_km, quote_reference,
    base_fee, distance_fee, weight_fee, size_surcharge, delivery_fee, currency,
    payment_method, payment_status, cod_amount,
    status, failed_attempt_count, delivery_instructions,
    assigned_courier_id, assigned_courier_name, assigned_courier_phone, assigned_courier_vehicle,
    recipient_confirmed_name, signature_reference, delivered_at,
    created_at, updated_at
) VALUES
    -- 1. CONFIRMED (unassigned pickup, Colombo same-branch)
    (
        2001, 'SD-SEED-2001', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '142 Galle Road, Colombo 03', 'Colombo', '00300', 6.9061, 79.8520,
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'merchant@swiftdrop.lk',
        '28 Ward Place, Colombo 07', 'Colombo', '00700', 6.9157, 79.8636,
        'Anushka Jayawardena', '+94 77 451 8820', 'anushka.j@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 4.20, 'QT-SEED-2001',
        350.00, 140.00, 100.00, 50.00, 640.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'CONFIRMED', 0, 'Call recipient 10 minutes before arrival at security gate.',
        NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    -- 2. CONFIRMED (branch drop-off, Colombo -> Kandy)
    (
        2002, 'SD-SEED-2002', 'CUSTOMER', 'cust-seed-001', 'customer@swiftdrop.lk', NULL,
        'BRANCH_DROPOFF',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo', '01000', 6.9271, 79.8612,
        'Nimal Perera', '+94 71 224 9011', 'customer@swiftdrop.lk',
        '64 Dalada Veediya, Kandy', 'Kandy', '20000', 7.2936, 80.6350,
        'Ruwan Bandara', '+94 77 889 1204', 'ruwan.b@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 115.40, 'QT-SEED-2002',
        450.00, 650.00, 150.00, 100.00, 1350.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'CONFIRMED', 0, 'Fragile ceramic gift box - keep upright.',
        NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    -- 3. PICKUP_ASSIGNED (Colombo same-branch)
    (
        2003, 'SD-SEED-2003', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '19 Park Street, Colombo 02', 'Colombo', '00200', 6.9195, 79.8558,
        'Colombo Tech Solutions', '+94 11 230 9182', 'dispatch@colombotech.lk',
        '105 Havelock Road, Colombo 05', 'Colombo', '00500', 6.8891, 79.8655,
        'Tharaka Wijesinghe', '+94 76 312 4401', 'tharaka.w@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 5.80, 'QT-SEED-2003',
        350.00, 180.00, 120.00, 100.00, 750.00, 'LKR',
        'COD', 'COD_PENDING_COLLECTION', 14500.00,
        'PICKUP_ASSIGNED', 0, 'Collect COD in cash or verified QR transfer.',
        'CR-101', 'Kamal Silva', '+94 77 123 4567', 'MOTORCYCLE', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    -- 4. AT_ORIGIN_BRANCH (ready for inter-branch transfer Colombo -> Kandy)
    (
        2004, 'SD-SEED-2004', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0819',
        'COURIER_PICKUP',
        '55 Barnes Place, Colombo 07', 'Colombo', '00700', 6.9125, 79.8669,
        'Artisan Crafts LK', '+94 11 268 3300', 'orders@artisancrafts.lk',
        '22 William Gopallawa Mawatha, Kandy', 'Kandy', '20000', 7.2844, 80.6298,
        'Sanduni Rathnayake', '+94 71 670 3319', 'sanduni.r@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 114.80, 'QT-SEED-2004',
        450.00, 620.00, 180.00, 100.00, 1350.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'AT_ORIGIN_BRANCH', 0, 'Handwoven textiles - moisture sensitive.',
        NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '9 hours', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    -- 5. AT_ORIGIN_BRANCH (ready for inter-branch transfer Colombo -> Galle)
    (
        2005, 'SD-SEED-2005', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0820',
        'BRANCH_DROPOFF',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo', '01000', 6.9271, 79.8612,
        'Lanka Fresh Roasters', '+94 11 244 7180', 'logistics@lankafresh.lk',
        '31 Pedlar Street, Galle Fort', 'Galle', '80000', 6.0267, 80.2170,
        'Dinesh De Silva', '+94 77 509 7742', 'dinesh.ds@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 3, 'GAL-MAIN', 'Galle Southern Hub',
        FALSE, 126.20, 'QT-SEED-2005',
        450.00, 680.00, 220.00, 150.00, 1500.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'AT_ORIGIN_BRANCH', 0, 'Roasted coffee beans - deliver before 5 PM.',
        NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '10 hours', CURRENT_TIMESTAMP - INTERVAL '6 hours'
    ),
    -- 6. IN_TRANSIT (inter-branch Colombo -> Kandy)
    (
        2006, 'SD-SEED-2006', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '82 Nawam Mawatha, Colombo 02', 'Colombo', '00200', 6.9212, 79.8511,
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'merchant@swiftdrop.lk',
        '91 Katugastota Road, Kandy', 'Kandy', '20000', 7.3112, 80.6290,
        'Chamara Ekanayake', '+94 77 944 2108', 'chamara.e@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 118.00, 'QT-SEED-2006',
        450.00, 640.00, 200.00, 100.00, 1390.00, 'LKR',
        'COD', 'COD_PENDING_COLLECTION', 8900.00,
        'IN_TRANSIT', 0, 'Verify invoice copy on arrival at Kandy hub.',
        'CR-102', 'Sunil Wickramasinghe', '+94 71 987 6543', 'VAN', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    -- 7. AT_DESTINATION_BRANCH (unassigned delivery job in Colombo)
    (
        2007, 'SD-SEED-2007', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0821',
        'COURIER_PICKUP',
        '14 Temple Road, Kandy', 'Kandy', '20000', 7.2914, 80.6382,
        'Kandy Spice House', '+94 81 220 5541', 'orders@kandyspice.lk',
        '44 Duplication Road, Colombo 04', 'Colombo', '00400', 6.8955, 79.8554,
        'Malini Fernando', '+94 77 321 9980', 'malini.f@example.lk',
        2, 'KDY-MAIN', 'Kandy Regional Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        FALSE, 116.50, 'QT-SEED-2007',
        450.00, 620.00, 120.00, 50.00, 1240.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'AT_DESTINATION_BRANCH', 0, 'Leave with reception if recipient is in a meeting.',
        NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '4 hours'
    ),
    -- 8. OUT_FOR_DELIVERY (Colombo active delivery)
    (
        2008, 'SD-SEED-2008', 'CUSTOMER', 'cust-seed-001', 'customer@swiftdrop.lk', NULL,
        'COURIER_PICKUP',
        '12 Rosmead Place, Colombo 07', 'Colombo', '00700', 6.9138, 79.8622,
        'Nimal Perera', '+94 71 224 9011', 'customer@swiftdrop.lk',
        '77 Marine Drive, Colombo 06', 'Colombo', '00600', 6.8741, 79.8595,
        'Kavinda Rathnayake', '+94 70 555 1234', 'kavinda.r@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 6.40, 'QT-SEED-2008',
        350.00, 190.00, 80.00, 0.00, 620.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'OUT_FOR_DELIVERY', 0, 'Apartment 4B - use intercom code 402.',
        'CR-103', 'Kasun Dias', '+94 72 333 8899', 'MOTORCYCLE', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '18 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    -- 9. OUT_FOR_DELIVERY (Colombo urgent COD)
    (
        2009, 'SD-SEED-2009', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '19 Park Street, Colombo 02', 'Colombo', '00200', 6.9195, 79.8558,
        'Colombo Tech Solutions', '+94 11 230 9182', 'dispatch@colombotech.lk',
        '210 High Level Road, Nugegoda', 'Colombo', '10250', 6.8649, 79.8997,
        'Isuru Madushanka', '+94 77 618 4022', 'isuru.m@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 9.80, 'QT-SEED-2009',
        350.00, 260.00, 140.00, 100.00, 850.00, 'LKR',
        'COD', 'COD_PENDING_COLLECTION', 22500.00,
        'OUT_FOR_DELIVERY', 0, 'High-value electronics - OTP verification required.',
        'CR-107', 'Nuwan Perera', '+94 77 812 3409', 'VAN', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '12 hours', CURRENT_TIMESTAMP - INTERVAL '45 minutes'
    ),
    -- 10. DELIVERED (today, Colombo)
    (
        2010, 'SD-SEED-2010', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '142 Galle Road, Colombo 03', 'Colombo', '00300', 6.9061, 79.8520,
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'merchant@swiftdrop.lk',
        '15 Horton Place, Colombo 07', 'Colombo', '00700', 6.9114, 79.8658,
        'Priyantha Gunawardena', '+94 77 901 5521', 'priyantha.g@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 3.90, 'QT-SEED-2010',
        350.00, 120.00, 80.00, 0.00, 550.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'DELIVERED', 0, 'Delivered to front desk.',
        'CR-101', 'Kamal Silva', '+94 77 123 4567', 'MOTORCYCLE',
        'Priyantha Gunawardena', 'SIG-SEED-2010', CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    -- 11. DELIVERED (3 days ago, Colombo -> Kandy)
    (
        2011, 'SD-SEED-2011', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0819',
        'COURIER_PICKUP',
        '55 Barnes Place, Colombo 07', 'Colombo', '00700', 6.9125, 79.8669,
        'Artisan Crafts LK', '+94 11 268 3300', 'orders@artisancrafts.lk',
        '88 Peradeniya Road, Kandy', 'Kandy', '20000', 7.2799, 80.6184,
        'Dilini Senanayake', '+94 71 845 6612', 'dilini.s@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 114.20, 'QT-SEED-2011',
        450.00, 620.00, 150.00, 50.00, 1270.00, 'LKR',
        'COD', 'COD_COLLECTED', 6400.00,
        'DELIVERED', 0, 'COD collected in full.',
        'CR-105', 'Mahesh Alwis', '+94 78 666 9900', 'VAN',
        'Dilini Senanayake', 'SIG-SEED-2011', CURRENT_TIMESTAMP - INTERVAL '3 days',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '3 days'
    ),
    -- 12. DELIVERED (7 days ago, Colombo)
    (
        2012, 'SD-SEED-2012', 'CUSTOMER', 'cust-seed-001', 'customer@swiftdrop.lk', NULL,
        'BRANCH_DROPOFF',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo', '01000', 6.9271, 79.8612,
        'Nimal Perera', '+94 71 224 9011', 'customer@swiftdrop.lk',
        '33 Nawala Road, Rajagiriya', 'Colombo', '10107', 6.9041, 79.8920,
        'Sajith Wickrama', '+94 77 204 8891', 'sajith.w@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 6.10, 'QT-SEED-2012',
        350.00, 180.00, 100.00, 0.00, 630.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'DELIVERED', 0, 'Photo proof captured at gate.',
        'CR-104', 'Saman Kumara', '+94 75 444 1122', 'BICYCLE',
        'Sajith Wickrama', 'SIG-SEED-2012', CURRENT_TIMESTAMP - INTERVAL '7 days',
        CURRENT_TIMESTAMP - INTERVAL '8 days', CURRENT_TIMESTAMP - INTERVAL '7 days'
    ),
    -- 13. DELIVERED (14 days ago, Galle)
    (
        2013, 'SD-SEED-2013', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0822',
        'COURIER_PICKUP',
        '18 Church Street, Galle Fort', 'Galle', '80000', 6.0273, 80.2179,
        'Southern Linen Co.', '+94 91 223 1188', 'shipping@southernlinen.lk',
        '49 Matara Road, Unawatuna', 'Galle', '80600', 6.0174, 80.2493,
        'Harsha Gamage', '+94 77 771 2309', 'harsha.g@example.lk',
        3, 'GAL-MAIN', 'Galle Southern Hub', 3, 'GAL-MAIN', 'Galle Southern Hub',
        TRUE, 5.40, 'QT-SEED-2013',
        350.00, 160.00, 120.00, 50.00, 680.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'DELIVERED', 0, 'Signed by store manager.',
        'CR-110', 'Chathura Fernando', '+94 76 551 9034', 'VAN',
        'Harsha Gamage', 'SIG-SEED-2013', CURRENT_TIMESTAMP - INTERVAL '14 days',
        CURRENT_TIMESTAMP - INTERVAL '15 days', CURRENT_TIMESTAMP - INTERVAL '14 days'
    ),
    -- 14. PENDING_DISPATCHER_DECISION (3 failed attempts, Colombo)
    (
        2014, 'SD-SEED-2014', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0812',
        'COURIER_PICKUP',
        '142 Galle Road, Colombo 03', 'Colombo', '00300', 6.9061, 79.8520,
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'merchant@swiftdrop.lk',
        '90 Negombo Road, Wattala', 'Colombo', '11300', 6.9890, 79.8917,
        'Roshan Mendis', '+94 77 412 0091', 'roshan.m@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 11.40, 'QT-SEED-2014',
        350.00, 310.00, 100.00, 50.00, 810.00, 'LKR',
        'COD', 'COD_PENDING_COLLECTION', 5200.00,
        'PENDING_DISPATCHER_DECISION', 3, 'Recipient unreachable across 3 consecutive attempts.',
        'CR-103', 'Kasun Dias', '+94 72 333 8899', 'MOTORCYCLE', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '6 days', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    -- 15. RETURN_TO_SENDER (escalated & RTS initiated, Colombo)
    (
        2015, 'SD-SEED-2015', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0819',
        'COURIER_PICKUP',
        '55 Barnes Place, Colombo 07', 'Colombo', '00700', 6.9125, 79.8669,
        'Artisan Crafts LK', '+94 11 268 3300', 'orders@artisancrafts.lk',
        '128 Galle Road, Mount Lavinia', 'Colombo', '10370', 6.8301, 79.8638,
        'Nadeesha Perera', '+94 71 998 3102', 'nadeesha.p@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 10.60, 'QT-SEED-2015',
        350.00, 290.00, 120.00, 50.00, 810.00, 'LKR',
        'COD', 'FAILED', 7800.00,
        'RETURN_TO_SENDER', 2, 'Recipient refused COD parcel; RTS authorized by dispatcher.',
        'CR-101', 'Kamal Silva', '+94 77 123 4567', 'MOTORCYCLE', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '10 days', CURRENT_TIMESTAMP - INTERVAL '1 day'
    ),
    -- 16. DELIVERED (21 days ago, Colombo)
    (
        2016, 'SD-SEED-2016', 'MERCHANT', NULL, 'merchant@swiftdrop.lk', 'APP-2026-0820',
        'COURIER_PICKUP',
        '76 Union Place, Colombo 02', 'Colombo', '00200', 6.9218, 79.8587,
        'Lanka Fresh Roasters', '+94 11 244 7180', 'logistics@lankafresh.lk',
        '52 Reid Avenue, Colombo 07', 'Colombo', '00700', 6.9022, 79.8614,
        'Gayan Samarasinghe', '+94 77 654 2190', 'gayan.s@example.lk',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 3.60, 'QT-SEED-2016',
        350.00, 110.00, 90.00, 0.00, 550.00, 'LKR',
        'PREPAID', 'PAID', 0.00,
        'DELIVERED', 0, 'Delivered on schedule.',
        'CR-100', 'Demo Courier (Colombo)', '+94 77 123 4560', 'MOTORCYCLE',
        'Gayan Samarasinghe', 'SIG-SEED-2016', CURRENT_TIMESTAMP - INTERVAL '20 days',
        CURRENT_TIMESTAMP - INTERVAL '21 days', CURRENT_TIMESTAMP - INTERVAL '20 days'
    )
ON CONFLICT (tracking_number) DO NOTHING;

SELECT setval('delivery_orders_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM delivery_orders), 1));

-- Parcels (1-to-1 with seeded delivery_orders)
INSERT INTO parcels (order_id, description, parcel_size, weight_kg, fragile, declared_value, created_at)
SELECT
    o.id,
    CASE o.tracking_number
        WHEN 'SD-SEED-2001' THEN 'Organic Ceylon Black Tea Gift Assortment'
        WHEN 'SD-SEED-2002' THEN 'Handcrafted Porcelain Tea Set'
        WHEN 'SD-SEED-2003' THEN 'Wireless Mechanical Keyboard & Dock'
        WHEN 'SD-SEED-2004' THEN 'Handloom Cotton Table Runner Set'
        WHEN 'SD-SEED-2005' THEN 'Single-Origin Arabica Coffee Beans (4kg)'
        WHEN 'SD-SEED-2006' THEN 'Premium Green Tea Export Samples'
        WHEN 'SD-SEED-2007' THEN 'Ceylon Cinnamon & Cardamom Spice Pack'
        WHEN 'SD-SEED-2008' THEN 'Legal Documents & Contract Folder'
        WHEN 'SD-SEED-2009' THEN 'Enterprise Network Router Kit'
        WHEN 'SD-SEED-2010' THEN 'Specialty Tea Tasting Box'
        WHEN 'SD-SEED-2011' THEN 'Carved Wooden Wall Art Panel'
        WHEN 'SD-SEED-2012' THEN 'Personal Apparel Parcel'
        WHEN 'SD-SEED-2013' THEN 'Resort Linen Bedding Bundle'
        WHEN 'SD-SEED-2014' THEN 'Herbal Infusion Retail Carton'
        WHEN 'SD-SEED-2015' THEN 'Brass Oil Lamp Decorative Set'
        ELSE 'Specialty Roasted Coffee Pack'
    END,
    CASE
        WHEN o.tracking_number IN ('SD-SEED-2005', 'SD-SEED-2006', 'SD-SEED-2013') THEN 'LARGE'
        WHEN o.tracking_number IN ('SD-SEED-2008', 'SD-SEED-2010', 'SD-SEED-2012') THEN 'SMALL'
        ELSE 'MEDIUM'
    END,
    CASE o.tracking_number
        WHEN 'SD-SEED-2005' THEN 4.20
        WHEN 'SD-SEED-2006' THEN 3.60
        WHEN 'SD-SEED-2013' THEN 3.80
        WHEN 'SD-SEED-2008' THEN 0.50
        ELSE 1.85
    END,
    o.tracking_number IN ('SD-SEED-2002', 'SD-SEED-2009', 'SD-SEED-2015'),
    CASE
        WHEN o.cod_amount > 0 THEN o.cod_amount
        ELSE 4500.00
    END,
    o.created_at
FROM delivery_orders o
WHERE o.tracking_number LIKE 'SD-SEED-%'
ON CONFLICT (order_id) DO NOTHING;

-- Tracking Events (idempotent guard per order + status)
INSERT INTO tracking_events (order_id, status, location, description, actor_id, actor_role, recorded_at)
SELECT
    o.id,
    'CONFIRMED',
    o.origin_branch_name,
    'Order confirmed and queued at origin hub.',
    'system-seed',
    'SYSTEM',
    o.created_at
FROM delivery_orders o
WHERE o.tracking_number LIKE 'SD-SEED-%'
  AND NOT EXISTS (
      SELECT 1 FROM tracking_events te WHERE te.order_id = o.id AND te.status = 'CONFIRMED'
  );

INSERT INTO tracking_events (order_id, status, location, description, actor_id, actor_role, recorded_at)
SELECT
    o.id,
    o.status,
    CASE
        WHEN o.status IN ('DELIVERED', 'OUT_FOR_DELIVERY', 'PENDING_DISPATCHER_DECISION') THEN o.dropoff_city
        ELSE o.destination_branch_name
    END,
    'Operational status updated to ' || o.status || '.',
    COALESCE(o.assigned_courier_id, 'dispatcher-cmb'),
    CASE WHEN o.assigned_courier_id IS NOT NULL THEN 'COURIER' ELSE 'DISPATCHER' END,
    o.updated_at
FROM delivery_orders o
WHERE o.tracking_number LIKE 'SD-SEED-%'
  AND o.status <> 'CONFIRMED'
  AND NOT EXISTS (
      SELECT 1 FROM tracking_events te WHERE te.order_id = o.id AND te.status = o.status
  );

-- Payment References (idempotent guard per order)
INSERT INTO payment_references (
    order_id, payment_method, payment_status, delivery_fee_amount, cod_collection_amount,
    currency, gateway_provider, external_transaction_ref, verified, verified_at, notes,
    created_at, updated_at
)
SELECT
    o.id,
    o.payment_method,
    o.payment_status,
    o.delivery_fee,
    o.cod_amount,
    o.currency,
    CASE WHEN o.payment_method = 'PREPAID' THEN 'PAYHERE_LK' ELSE 'CASH_ON_DELIVERY' END,
    'PAY-' || o.tracking_number,
    o.payment_status IN ('PAID', 'COD_COLLECTED'),
    CASE WHEN o.payment_status IN ('PAID', 'COD_COLLECTED') THEN o.updated_at ELSE NULL END,
    'Seeded payment reference',
    o.created_at,
    o.updated_at
FROM delivery_orders o
WHERE o.tracking_number LIKE 'SD-SEED-%'
  AND NOT EXISTS (
      SELECT 1 FROM payment_references pr WHERE pr.order_id = o.id
  );
