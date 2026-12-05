-- =============================================================================
-- SwiftDrop Development Seed: 03 - Dispatch Operations (swiftdrop_dispatch)
-- Covers: couriers, pickup_tasks, delivery_jobs, transfer_manifests,
-- transfer_manifest_parcels, delivery_exceptions, return_tasks,
-- courier_assignments, courier_assignment_history, delivery_attempts,
-- proofs_of_delivery, parcel_custody_records.
-- 100% idempotent (ON CONFLICT DO NOTHING / WHERE NOT EXISTS). Never deletes data.
-- =============================================================================

-- 1. Additional Couriers across all availability states (AVAILABLE, BUSY, ON_BREAK, OFFLINE)
INSERT INTO couriers (
    courier_code, user_id, name, phone, email, vehicle_type, vehicle_plate,
    branch_id, branch_code, branch_name, zone, availability_status,
    max_capacity, completed_today, total_completed_lifetime, rating, shift_start, last_active_at
) VALUES
    ('CR-107', 'courier-107', 'Nuwan Perera', '+94 77 812 3409', 'nuwan.p@swiftdrop.lk', 'VAN', 'WP CAE-7721', 1, 'CMB-CENTRAL', 'Colombo Central Hub', 'Zone D - Colombo Suburbs', 'BUSY', 12, 6, 1120, 4.92, '07:30 AM', CURRENT_TIMESTAMP - INTERVAL '5 minutes'),
    ('CR-108', 'courier-108', 'Dilshan Jayawardena', '+94 71 452 8810', 'dilshan.j@swiftdrop.lk', 'MOTORCYCLE', 'WP BDG-3314', 1, 'CMB-CENTRAL', 'Colombo Central Hub', 'Zone B - Colombo East', 'ON_BREAK', 8, 3, 640, 4.78, '08:00 AM', CURRENT_TIMESTAMP - INTERVAL '18 minutes'),
    ('CR-109', 'courier-109', 'Tharindu Bandara', '+94 77 319 6640', 'tharindu.b@swiftdrop.lk', 'MOTORCYCLE', 'CP BDF-5109', 2, 'KDY-MAIN', 'Kandy Regional Hub', 'Zone K - Peradeniya & Katugastota', 'AVAILABLE', 8, 4, 590, 4.85, '08:00 AM', CURRENT_TIMESTAMP - INTERVAL '8 minutes'),
    ('CR-110', 'courier-110', 'Chathura Fernando', '+94 76 551 9034', 'chathura.f@swiftdrop.lk', 'VAN', 'SP CAF-2084', 3, 'GAL-MAIN', 'Galle Southern Hub', 'Zone G - Galle & Unawatuna', 'BUSY', 10, 5, 815, 4.88, '07:45 AM', CURRENT_TIMESTAMP - INTERVAL '10 minutes')
ON CONFLICT (courier_code) DO NOTHING;

-- 2. Pickup Tasks (PENDING_ASSIGNMENT, ASSIGNED, BRANCH_RECEIVED ready for inter-branch transfers)
INSERT INTO pickup_tasks (
    task_code, order_id, tracking_number, pickup_method, status, priority,
    origin_branch_id, origin_branch_code, origin_branch_name,
    destination_branch_id, destination_branch_code, destination_branch_name,
    same_branch, merchant_name, sender_name, sender_phone, pickup_address, pickup_city,
    recipient_name, recipient_phone, dropoff_address, dropoff_city,
    parcel_category, parcel_size, weight_kg, fragile, handling_notes,
    distance_km, delivery_fee, payment_method, cod_amount,
    assigned_courier_id, assigned_courier_code, assigned_courier_name,
    parcel_reference, branch_confirmed_by_employee_id, branch_confirmed_by_employee_name,
    branch_confirmed_at, picked_up_at, created_at, updated_at
) VALUES
    (
        'PKP-SEED-01', '2001', 'SD-SEED-2001', 'COURIER_PICKUP', 'PENDING_ASSIGNMENT', 'URGENT',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 'Ceylon Organic Tea Exports', 'Ceylon Organic Tea Exports', '+94 11 257 4411',
        '142 Galle Road, Colombo 03', 'Colombo',
        'Anushka Jayawardena', '+94 77 451 8820', '28 Ward Place, Colombo 07', 'Colombo',
        'Organic Tea Gift Box', 'MEDIUM', 1.85, FALSE, 'Call 10 minutes before pickup.',
        4.20, 640.00, 'PREPAID', 0.00,
        NULL, NULL, NULL, 'PCL-SEED-2001', NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    (
        'PKP-SEED-02', '2002', 'SD-SEED-2002', 'BRANCH_DROPOFF', 'PENDING_ASSIGNMENT', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 'Walk-in Customer', 'Nimal Perera', '+94 71 224 9011',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo',
        'Ruwan Bandara', '+94 77 889 1204', '64 Dalada Veediya, Kandy', 'Kandy',
        'Fragile Ceramic Gift Set', 'MEDIUM', 2.40, TRUE, 'Fragile - keep upright.',
        115.40, 1350.00, 'PREPAID', 0.00,
        NULL, NULL, NULL, 'PCL-SEED-2002', NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    (
        'PKP-SEED-03', '2003', 'SD-SEED-2003', 'COURIER_PICKUP', 'ASSIGNED', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        TRUE, 'Colombo Tech Solutions', 'Colombo Tech Solutions', '+94 11 230 9182',
        '19 Park Street, Colombo 02', 'Colombo',
        'Tharaka Wijesinghe', '+94 76 312 4401', '105 Havelock Road, Colombo 05', 'Colombo',
        'Electronics Accessory Kit', 'MEDIUM', 1.90, TRUE, 'COD parcel - seal verification needed.',
        5.80, 750.00, 'COD', 14500.00,
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        'PCL-SEED-2003', NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    (
        'PKP-SEED-04', '2004', 'SD-SEED-2004', 'COURIER_PICKUP', 'BRANCH_RECEIVED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 'Artisan Crafts LK', 'Artisan Crafts LK', '+94 11 268 3300',
        '55 Barnes Place, Colombo 07', 'Colombo',
        'Sanduni Rathnayake', '+94 71 670 3319', '22 William Gopallawa Mawatha, Kandy', 'Kandy',
        'Handloom Textiles', 'MEDIUM', 2.10, FALSE, 'Ready at Colombo hub for Kandy transfer.',
        114.80, 1350.00, 'PREPAID', 0.00,
        (SELECT id FROM couriers WHERE courier_code = 'CR-100'), 'CR-100', 'Demo Courier (Colombo)',
        'PCL-SEED-2004', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '7 hours',
        CURRENT_TIMESTAMP - INTERVAL '9 hours', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    (
        'PKP-SEED-05', '2005', 'SD-SEED-2005', 'BRANCH_DROPOFF', 'BRANCH_RECEIVED', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 3, 'GAL-MAIN', 'Galle Southern Hub',
        FALSE, 'Lanka Fresh Roasters', 'Lanka Fresh Roasters', '+94 11 244 7180',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo',
        'Dinesh De Silva', '+94 77 509 7742', '31 Pedlar Street, Galle Fort', 'Galle',
        'Roasted Coffee Beans', 'LARGE', 4.20, FALSE, 'Ready at Colombo hub for Galle transfer.',
        126.20, 1500.00, 'PREPAID', 0.00,
        NULL, NULL, NULL, 'PCL-SEED-2005', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '6 hours', CURRENT_TIMESTAMP - INTERVAL '6 hours',
        CURRENT_TIMESTAMP - INTERVAL '10 hours', CURRENT_TIMESTAMP - INTERVAL '6 hours'
    ),
    (
        'PKP-SEED-06', '2006', 'SD-SEED-2006', 'COURIER_PICKUP', 'BRANCH_RECEIVED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 2, 'KDY-MAIN', 'Kandy Regional Hub',
        FALSE, 'Ceylon Organic Tea Exports', 'Ceylon Organic Tea Exports', '+94 11 257 4411',
        '82 Nawam Mawatha, Colombo 02', 'Colombo',
        'Chamara Ekanayake', '+94 77 944 2108', '91 Katugastota Road, Kandy', 'Kandy',
        'Green Tea Export Samples', 'LARGE', 3.60, FALSE, 'Manifested on TRN-SEED-02.',
        118.00, 1390.00, 'COD', 8900.00,
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'CR-102', 'Sunil Wickramasinghe',
        'PCL-SEED-2006', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '18 hours', CURRENT_TIMESTAMP - INTERVAL '20 hours',
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '18 hours'
    )
ON CONFLICT (task_code) DO NOTHING;

-- 3. Delivery Jobs across all lifecycle states & dates (last 21 days -> today)
INSERT INTO delivery_jobs (
    job_code, order_id, tracking_number, status, priority,
    branch_id, branch_code, branch_name,
    origin_branch_id, origin_branch_code, origin_branch_name,
    destination_branch_id, destination_branch_code, destination_branch_name,
    merchant_name, merchant_contact, sender_name, sender_phone,
    pickup_address, pickup_city, recipient_name, recipient_phone,
    delivery_address, delivery_city, parcel_category, parcel_size,
    weight_kg, dimensions, handling_notes, distance_km, payout_lkr,
    payment_method, cod_amount, attempt_count, max_attempts,
    assigned_courier_id, assigned_courier_code, assigned_courier_name,
    assigned_courier_phone, assigned_courier_vehicle,
    assigned_at, accepted_at, picked_up_at, delivered_at, completed_at,
    created_at, updated_at
) VALUES
    -- UNASSIGNED #1 (URGENT, Colombo)
    (
        'JOB-SEED-01', '2007', 'SD-SEED-2007', 'UNASSIGNED', 'URGENT',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Kandy Spice House', '+94 81 220 5541', 'Kandy Spice House', '+94 81 220 5541',
        '14 Temple Road, Kandy', 'Kandy',
        'Malini Fernando', '+94 77 321 9980', '44 Duplication Road, Colombo 04', 'Colombo',
        'Ceylon Spice Assortment', 'MEDIUM', 1.80, '28x20x14 cm',
        'Priority arrival from Kandy - deliver before 4 PM.', 116.50, 1240.00,
        'PREPAID', 0.00, 0, 3,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '4 hours'
    ),
    -- UNASSIGNED #2 (HIGH, Colombo)
    (
        'JOB-SEED-02', '2021', 'SD-SEED-2021', 'UNASSIGNED', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Colombo Tech Solutions', '+94 11 230 9182', 'Colombo Tech Solutions', '+94 11 230 9182',
        '19 Park Street, Colombo 02', 'Colombo',
        'Shehan Alwis', '+94 77 884 1190', '61 Baseline Road, Colombo 09', 'Colombo',
        'Laptop Replacement Battery', 'SMALL', 0.95, '22x14x8 cm',
        'Fragile electronics - anti-static sleeve inside.', 6.20, 690.00,
        'COD', 11200.00, 0, 3,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    -- UNASSIGNED #3 (NORMAL, Colombo)
    (
        'JOB-SEED-03', '2022', 'SD-SEED-2022', 'UNASSIGNED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Lanka Fresh Roasters', '+94 11 244 7180', 'Lanka Fresh Roasters', '+94 11 244 7180',
        '76 Union Place, Colombo 02', 'Colombo',
        'Amaya Wijeratne', '+94 71 305 7712', '128 Nawala Road, Nugegoda', 'Colombo',
        'Specialty Coffee Subscription', 'MEDIUM', 1.50, '26x18x12 cm',
        'Standard residential delivery.', 7.40, 650.00,
        'PREPAID', 0.00, 0, 3,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    -- UNASSIGNED #4 (NORMAL, Kandy)
    (
        'JOB-SEED-04', '2023', 'SD-SEED-2023', 'UNASSIGNED', 'NORMAL',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        'Artisan Crafts LK', '+94 11 268 3300', 'Artisan Crafts LK', '+94 11 268 3300',
        '55 Barnes Place, Colombo 07', 'Colombo',
        'Nishantha Herath', '+94 77 610 9244', '42 Peradeniya Road, Kandy', 'Kandy',
        'Batik Apparel Box', 'MEDIUM', 1.40, '30x22x10 cm',
        'Cleared at Kandy hub; awaiting courier dispatch.', 114.00, 1290.00,
        'PREPAID', 0.00, 0, 3,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    -- ASSIGNED #1 (Colombo)
    (
        'JOB-SEED-05', '2024', 'SD-SEED-2024', 'ASSIGNED', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'Ceylon Organic Tea Exports', '+94 11 257 4411',
        '142 Galle Road, Colombo 03', 'Colombo',
        'Dilhani Gunasekara', '+94 77 512 8840', '89 Kynsey Road, Colombo 08', 'Colombo',
        'Boutique Tea Tin Collection', 'MEDIUM', 2.10, '30x22x15 cm',
        'Office hours delivery 9 AM - 5 PM.', 5.10, 680.00,
        'PREPAID', 0.00, 0, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        '+94 77 123 4567', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '40 minutes', NULL, NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '40 minutes'
    ),
    -- ACCEPTED #1 (Colombo)
    (
        'JOB-SEED-06', '2025', 'SD-SEED-2025', 'ACCEPTED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Southern Linen Co.', '+94 91 223 1188', 'Southern Linen Co.', '+94 91 223 1188',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo',
        'Lakmal Jayasuriya', '+94 71 781 4409', '17 Gregory Road, Colombo 07', 'Colombo',
        'Linen Cushion Covers', 'MEDIUM', 1.60, '32x24x12 cm',
        'Courier accepted job at hub.', 4.60, 620.00,
        'PREPAID', 0.00, 0, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'CR-102', 'Sunil Wickramasinghe',
        '+94 71 987 6543', 'VAN',
        CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP - INTERVAL '35 minutes', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '35 minutes'
    ),
    -- IN_TRANSIT #1 (Colombo)
    (
        'JOB-SEED-07', '2008', 'SD-SEED-2008', 'IN_TRANSIT', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Nimal Perera', '+94 71 224 9011', 'Nimal Perera', '+94 71 224 9011',
        '12 Rosmead Place, Colombo 07', 'Colombo',
        'Kavinda Rathnayake', '+94 70 555 1234', '77 Marine Drive, Colombo 06', 'Colombo',
        'Legal Documents & Contract Folder', 'SMALL', 0.50, '32x24x3 cm',
        'Apartment 4B - use intercom code 402.', 6.40, 620.00,
        'PREPAID', 0.00, 0, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-103'), 'CR-103', 'Kasun Dias',
        '+94 72 333 8899', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '105 minutes',
        CURRENT_TIMESTAMP - INTERVAL '1 hour', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '18 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    -- IN_TRANSIT #2 (URGENT COD, Colombo)
    (
        'JOB-SEED-08', '2009', 'SD-SEED-2009', 'IN_TRANSIT', 'URGENT',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Colombo Tech Solutions', '+94 11 230 9182', 'Colombo Tech Solutions', '+94 11 230 9182',
        '19 Park Street, Colombo 02', 'Colombo',
        'Isuru Madushanka', '+94 77 618 4022', '210 High Level Road, Nugegoda', 'Colombo',
        'Enterprise Network Router Kit', 'MEDIUM', 2.40, '34x26x14 cm',
        'High-value COD - collect LKR 22,500 and OTP.', 9.80, 850.00,
        'COD', 22500.00, 0, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-107'), 'CR-107', 'Nuwan Perera',
        '+94 77 812 3409', 'VAN',
        CURRENT_TIMESTAMP - INTERVAL '90 minutes', CURRENT_TIMESTAMP - INTERVAL '75 minutes',
        CURRENT_TIMESTAMP - INTERVAL '45 minutes', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '12 hours', CURRENT_TIMESTAMP - INTERVAL '45 minutes'
    ),
    -- IN_TRANSIT #3 (Galle)
    (
        'JOB-SEED-09', '2026', 'SD-SEED-2026', 'IN_TRANSIT', 'HIGH',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        'Southern Linen Co.', '+94 91 223 1188', 'Southern Linen Co.', '+94 91 223 1188',
        '18 Church Street, Galle Fort', 'Galle',
        'Thilini Wijesekera', '+94 77 440 8122', '104 Galle Road, Hikkaduwa', 'Galle',
        'Boutique Hotel Bath Towels', 'LARGE', 5.20, '48x36x28 cm',
        'Deliver to hotel housekeeping entrance.', 17.50, 980.00,
        'PREPAID', 0.00, 0, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-110'), 'CR-110', 'Chathura Fernando',
        '+94 76 551 9034', 'VAN',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '110 minutes',
        CURRENT_TIMESTAMP - INTERVAL '50 minutes', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '8 hours', CURRENT_TIMESTAMP - INTERVAL '50 minutes'
    ),
    -- DELIVERED #1 (today, Colombo)
    (
        'JOB-SEED-10', '2010', 'SD-SEED-2010', 'DELIVERED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'Ceylon Organic Tea Exports', '+94 11 257 4411',
        '142 Galle Road, Colombo 03', 'Colombo',
        'Priyantha Gunawardena', '+94 77 901 5521', '15 Horton Place, Colombo 07', 'Colombo',
        'Specialty Tea Tasting Box', 'SMALL', 1.10, '24x18x10 cm',
        'Delivered and signed at reception.', 3.90, 550.00,
        'PREPAID', 0.00, 1, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        '+94 77 123 4567', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '4 hours 40 minutes',
        CURRENT_TIMESTAMP - INTERVAL '3 hours 30 minutes', CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    -- DELIVERED #2 (3 days ago, Kandy)
    (
        'JOB-SEED-11', '2011', 'SD-SEED-2011', 'DELIVERED', 'HIGH',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        'Artisan Crafts LK', '+94 11 268 3300', 'Artisan Crafts LK', '+94 11 268 3300',
        '55 Barnes Place, Colombo 07', 'Colombo',
        'Dilini Senanayake', '+94 71 845 6612', '88 Peradeniya Road, Kandy', 'Kandy',
        'Carved Wooden Wall Art Panel', 'MEDIUM', 2.60, '40x30x12 cm',
        'COD LKR 6,400 collected upon signature.', 114.20, 1270.00,
        'COD', 6400.00, 1, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-105'), 'CR-105', 'Mahesh Alwis',
        '+94 78 666 9900', 'VAN',
        CURRENT_TIMESTAMP - INTERVAL '3 days 5 hours', CURRENT_TIMESTAMP - INTERVAL '3 days 4 hours',
        CURRENT_TIMESTAMP - INTERVAL '3 days 3 hours', CURRENT_TIMESTAMP - INTERVAL '3 days',
        CURRENT_TIMESTAMP - INTERVAL '3 days',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '3 days'
    ),
    -- DELIVERED #3 (7 days ago, Colombo)
    (
        'JOB-SEED-12', '2012', 'SD-SEED-2012', 'DELIVERED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Nimal Perera', '+94 71 224 9011', 'Nimal Perera', '+94 71 224 9011',
        '45 D.R. Wijewardena Mawatha, Colombo 10', 'Colombo',
        'Sajith Wickrama', '+94 77 204 8891', '33 Nawala Road, Rajagiriya', 'Colombo',
        'Personal Apparel Parcel', 'SMALL', 0.85, '26x20x8 cm',
        'Photo proof captured.', 6.10, 630.00,
        'PREPAID', 0.00, 1, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-104'), 'CR-104', 'Saman Kumara',
        '+94 75 444 1122', 'BICYCLE',
        CURRENT_TIMESTAMP - INTERVAL '7 days 4 hours', CURRENT_TIMESTAMP - INTERVAL '7 days 3 hours',
        CURRENT_TIMESTAMP - INTERVAL '7 days 2 hours', CURRENT_TIMESTAMP - INTERVAL '7 days',
        CURRENT_TIMESTAMP - INTERVAL '7 days',
        CURRENT_TIMESTAMP - INTERVAL '8 days', CURRENT_TIMESTAMP - INTERVAL '7 days'
    ),
    -- DELIVERED #4 (14 days ago, Galle)
    (
        'JOB-SEED-13', '2013', 'SD-SEED-2013', 'DELIVERED', 'NORMAL',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        'Southern Linen Co.', '+94 91 223 1188', 'Southern Linen Co.', '+94 91 223 1188',
        '18 Church Street, Galle Fort', 'Galle',
        'Harsha Gamage', '+94 77 771 2309', '49 Matara Road, Unawatuna', 'Galle',
        'Resort Linen Bedding Bundle', 'LARGE', 3.80, '46x34x22 cm',
        'Signed by store manager.', 5.40, 680.00,
        'PREPAID', 0.00, 1, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-110'), 'CR-110', 'Chathura Fernando',
        '+94 76 551 9034', 'VAN',
        CURRENT_TIMESTAMP - INTERVAL '14 days 5 hours', CURRENT_TIMESTAMP - INTERVAL '14 days 4 hours',
        CURRENT_TIMESTAMP - INTERVAL '14 days 2 hours', CURRENT_TIMESTAMP - INTERVAL '14 days',
        CURRENT_TIMESTAMP - INTERVAL '14 days',
        CURRENT_TIMESTAMP - INTERVAL '15 days', CURRENT_TIMESTAMP - INTERVAL '14 days'
    ),
    -- PENDING_DISPATCHER_DECISION (3 failed attempts, Colombo)
    (
        'JOB-SEED-14', '2014', 'SD-SEED-2014', 'PENDING_DISPATCHER_DECISION', 'HIGH',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Ceylon Organic Tea Exports', '+94 11 257 4411', 'Ceylon Organic Tea Exports', '+94 11 257 4411',
        '142 Galle Road, Colombo 03', 'Colombo',
        'Roshan Mendis', '+94 77 412 0091', '90 Negombo Road, Wattala', 'Colombo',
        'Herbal Infusion Retail Carton', 'MEDIUM', 2.20, '32x24x18 cm',
        '3 consecutive failed attempts - escalated to dispatcher.', 11.40, 810.00,
        'COD', 5200.00, 3, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-103'), 'CR-103', 'Kasun Dias',
        '+94 72 333 8899', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '5 days',
        CURRENT_TIMESTAMP - INTERVAL '4 days', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '6 days', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    -- RETURN_TO_SENDER (Colombo)
    (
        'JOB-SEED-15', '2015', 'SD-SEED-2015', 'RETURN_TO_SENDER', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Artisan Crafts LK', '+94 11 268 3300', 'Artisan Crafts LK', '+94 11 268 3300',
        '55 Barnes Place, Colombo 07', 'Colombo',
        'Nadeesha Perera', '+94 71 998 3102', '128 Galle Road, Mount Lavinia', 'Colombo',
        'Brass Oil Lamp Decorative Set', 'MEDIUM', 2.75, '30x24x20 cm',
        'Recipient refused COD parcel; RTS courier assigned.', 10.60, 810.00,
        'COD', 7800.00, 2, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        '+94 77 123 4567', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '8 days', CURRENT_TIMESTAMP - INTERVAL '8 days',
        CURRENT_TIMESTAMP - INTERVAL '7 days', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '10 days', CURRENT_TIMESTAMP - INTERVAL '1 day'
    ),
    -- DELIVERED #5 (20 days ago, Colombo)
    (
        'JOB-SEED-16', '2016', 'SD-SEED-2016', 'DELIVERED', 'NORMAL',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Lanka Fresh Roasters', '+94 11 244 7180', 'Lanka Fresh Roasters', '+94 11 244 7180',
        '76 Union Place, Colombo 02', 'Colombo',
        'Gayan Samarasinghe', '+94 77 654 2190', '52 Reid Avenue, Colombo 07', 'Colombo',
        'Specialty Roasted Coffee Pack', 'MEDIUM', 1.65, '28x20x12 cm',
        'Delivered on time.', 3.60, 550.00,
        'PREPAID', 0.00, 1, 3,
        (SELECT id FROM couriers WHERE courier_code = 'CR-100'), 'CR-100', 'Demo Courier (Colombo)',
        '+94 77 123 4560', 'MOTORCYCLE',
        CURRENT_TIMESTAMP - INTERVAL '20 days 4 hours', CURRENT_TIMESTAMP - INTERVAL '20 days 3 hours',
        CURRENT_TIMESTAMP - INTERVAL '20 days 2 hours', CURRENT_TIMESTAMP - INTERVAL '20 days',
        CURRENT_TIMESTAMP - INTERVAL '20 days',
        CURRENT_TIMESTAMP - INTERVAL '21 days', CURRENT_TIMESTAMP - INTERVAL '20 days'
    )
ON CONFLICT (job_code) DO NOTHING;

-- 4. Inter-Branch Transfer Manifests (DRAFT, IN_TRANSIT, COMPLETED)
INSERT INTO transfer_manifests (
    manifest_code, origin_branch_id, origin_branch_code, origin_branch_name,
    destination_branch_id, destination_branch_code, destination_branch_name,
    status, assigned_courier_id, assigned_courier_code, assigned_courier_name,
    vehicle_type, vehicle_plate,
    expected_parcel_count, received_parcel_count, missing_parcel_count, damaged_parcel_count,
    origin_handover_by_id, origin_handover_by_name, origin_handover_at,
    departure_at, arrival_at, destination_received_by_id, destination_received_by_name,
    destination_received_at, completed_at, notes, created_by_id, created_by_name,
    created_at, updated_at
) VALUES
    (
        'TRN-SEED-01', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        3, 'GAL-MAIN', 'Galle Southern Hub',
        'DRAFT', NULL, NULL, NULL, NULL, NULL,
        1, 0, 0, 0,
        NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
        'Afternoon southern express consolidation manifest.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '4 hours'
    ),
    (
        'TRN-SEED-02', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        'IN_TRANSIT',
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'CR-102', 'Sunil Wickramasinghe',
        'VAN', 'WP CAS-4412',
        1, 0, 0, 0,
        'dispatcher-cmb', 'Colombo Central Dispatcher', CURRENT_TIMESTAMP - INTERVAL '3 hours 30 minutes',
        CURRENT_TIMESTAMP - INTERVAL '3 hours', NULL, NULL, NULL, NULL, NULL,
        'Dispatched via Colombo-Kandy highway linehaul.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '6 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    (
        'TRN-SEED-03', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        'COMPLETED',
        (SELECT id FROM couriers WHERE courier_code = 'CR-105'), 'CR-105', 'Mahesh Alwis',
        'VAN', 'WP CAH-9988',
        1, 1, 0, 0,
        'dispatcher-cmb', 'Colombo Central Dispatcher', CURRENT_TIMESTAMP - INTERVAL '4 days 6 hours',
        CURRENT_TIMESTAMP - INTERVAL '4 days 5 hours', CURRENT_TIMESTAMP - INTERVAL '4 days 1 hour',
        'dispatcher-kdy', 'Kandy Hub Dispatcher', CURRENT_TIMESTAMP - INTERVAL '4 days',
        CURRENT_TIMESTAMP - INTERVAL '4 days',
        'All parcels verified intact at Kandy Regional Hub.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '4 days'
    )
ON CONFLICT (manifest_code) DO NOTHING;

-- 5. Transfer Manifest Parcels
INSERT INTO transfer_manifest_parcels (
    manifest_id, pickup_task_id, order_id, tracking_number, parcel_reference,
    weight_kg, parcel_category, status, added_at, dispatched_at, received_at
)
SELECT
    (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-01'),
    (SELECT id FROM pickup_tasks WHERE task_code = 'PKP-SEED-05'),
    '2005', 'SD-SEED-2005', 'PCL-SEED-2005', 4.20, 'Roasted Coffee Beans',
    'MANIFESTED', CURRENT_TIMESTAMP - INTERVAL '4 hours', NULL, NULL
WHERE EXISTS (SELECT 1 FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-01')
ON CONFLICT (manifest_id, order_id) DO NOTHING;

INSERT INTO transfer_manifest_parcels (
    manifest_id, pickup_task_id, order_id, tracking_number, parcel_reference,
    weight_kg, parcel_category, status, added_at, dispatched_at, received_at
)
SELECT
    (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-02'),
    (SELECT id FROM pickup_tasks WHERE task_code = 'PKP-SEED-06'),
    '2006', 'SD-SEED-2006', 'PCL-SEED-2006', 3.60, 'Green Tea Export Samples',
    'DISPATCHED', CURRENT_TIMESTAMP - INTERVAL '6 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours', NULL
WHERE EXISTS (SELECT 1 FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-02')
ON CONFLICT (manifest_id, order_id) DO NOTHING;

INSERT INTO transfer_manifest_parcels (
    manifest_id, pickup_task_id, order_id, tracking_number, parcel_reference,
    weight_kg, parcel_category, status, added_at, dispatched_at, received_at
)
SELECT
    (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-03'),
    NULL,
    '2011', 'SD-SEED-2011', 'PCL-SEED-2011', 2.60, 'Carved Wooden Wall Art Panel',
    'RECEIVED', CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '4 days 5 hours',
    CURRENT_TIMESTAMP - INTERVAL '4 days'
WHERE EXISTS (SELECT 1 FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-03')
ON CONFLICT (manifest_id, order_id) DO NOTHING;

-- 6. Delivery Exceptions (PENDING_DECISION, RESOLVED -> RTS, UNDER_INVESTIGATION)
INSERT INTO delivery_exceptions (
    exception_code, delivery_job_id, order_id, tracking_number,
    branch_id, branch_code, branch_name, exception_type, status,
    failed_attempt_count, last_failure_reason,
    decision_action, decision_reason, decided_by_id, decided_by_name, decided_by_role, decided_at,
    parcel_reference, description, responsible_user_id, responsible_user_name, responsible_user_role,
    reported_at, resolution_notes, created_at, updated_at
) VALUES
    (
        'EXC-SEED-01',
        (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-14'),
        '2014', 'SD-SEED-2014',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 'MAX_ATTEMPTS_EXCEEDED', 'PENDING_DECISION',
        3, 'Recipient phone switched off and premises locked across 3 attempts.',
        NULL, NULL, NULL, NULL, NULL, NULL,
        'PCL-SEED-2014', 'Maximum 3 delivery attempts reached. Awaiting dispatcher decision (Reschedule / Hold / RTS).',
        'courier-103', 'Kasun Dias', 'COURIER',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', NULL,
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    (
        'EXC-SEED-02',
        (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-15'),
        '2015', 'SD-SEED-2015',
        1, 'CMB-CENTRAL', 'Colombo Central Hub', 'RECIPIENT_REFUSED', 'RESOLVED',
        2, 'Recipient declined COD order at doorstep.',
        'RETURN_TO_SENDER', 'Merchant confirmed return authorization via phone.',
        'dispatcher-cmb', 'Colombo Central Dispatcher', 'DISPATCHER', CURRENT_TIMESTAMP - INTERVAL '1 day',
        'PCL-SEED-2015', 'Recipient refused parcel on second attempt.',
        'courier-101', 'Kamal Silva', 'COURIER',
        CURRENT_TIMESTAMP - INTERVAL '2 days', 'RTS task RTS-SEED-01 initiated and assigned to Kamal Silva.',
        CURRENT_TIMESTAMP - INTERVAL '2 days', CURRENT_TIMESTAMP - INTERVAL '1 day'
    )
ON CONFLICT (exception_code) DO NOTHING;

-- 7. Return Tasks (RTS)
INSERT INTO return_tasks (
    return_code, order_id, tracking_number, parcel_reference,
    delivery_job_id, exception_id,
    current_branch_id, current_branch_code, current_branch_name,
    origin_branch_id, origin_branch_code, origin_branch_name,
    return_to_name, return_to_phone, return_address, reason, status,
    assigned_courier_id, assigned_courier_code, assigned_courier_name,
    movement_notes, initiated_by_id, initiated_by_name,
    initiated_at, assigned_at, created_at, updated_at
) VALUES
    (
        'RTS-SEED-01', '2015', 'SD-SEED-2015', 'PCL-SEED-2015',
        (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-15'),
        (SELECT id FROM delivery_exceptions WHERE exception_code = 'EXC-SEED-02'),
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        'Artisan Crafts LK', '+94 11 268 3300', '55 Barnes Place, Colombo 07',
        'Recipient refused COD parcel after 2 attempts.', 'COURIER_ASSIGNED',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        'Scheduled for afternoon merchant return drop-off.',
        'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '12 hours',
        CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '12 hours'
    )
ON CONFLICT (return_code) DO NOTHING;

-- 8. Courier Assignments (PICKUP, DELIVERY, TRANSFER, RETURN)
INSERT INTO courier_assignments (
    assignment_code, task_type, pickup_task_id, delivery_job_id, transfer_manifest_id, return_task_id,
    order_id, tracking_number, branch_id, branch_code, branch_name,
    courier_id, status, priority, notes,
    assigned_by_user_id, assigned_by_name,
    assigned_at, accepted_at, picked_up_at, completed_at, created_at, updated_at
) VALUES
    (
        'ASN-SEED-01', 'PICKUP',
        (SELECT id FROM pickup_tasks WHERE task_code = 'PKP-SEED-03'), NULL, NULL, NULL,
        '2003', 'SD-SEED-2003', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'ASSIGNED', 'HIGH',
        'Merchant warehouse pickup at Park Street.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '1 hour', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    (
        'ASN-SEED-02', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-05'), NULL, NULL,
        '2024', 'SD-SEED-2024', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'ASSIGNED', 'HIGH',
        'Assign to Colombo Central zone courier.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '40 minutes', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '40 minutes', CURRENT_TIMESTAMP - INTERVAL '40 minutes'
    ),
    (
        'ASN-SEED-03', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-06'), NULL, NULL,
        '2025', 'SD-SEED-2025', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'ACCEPTED', 'NORMAL',
        'Courier accepted delivery manifest.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP - INTERVAL '35 minutes', NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP - INTERVAL '35 minutes'
    ),
    (
        'ASN-SEED-04', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-07'), NULL, NULL,
        '2008', 'SD-SEED-2008', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-103'), 'IN_TRANSIT', 'NORMAL',
        'Out for delivery on Marine Drive route.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '105 minutes',
        CURRENT_TIMESTAMP - INTERVAL '1 hour', NULL,
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    ),
    (
        'ASN-SEED-05', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-08'), NULL, NULL,
        '2009', 'SD-SEED-2009', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-107'), 'IN_TRANSIT', 'URGENT',
        'Urgent COD electronics delivery to Nugegoda.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '90 minutes', CURRENT_TIMESTAMP - INTERVAL '75 minutes',
        CURRENT_TIMESTAMP - INTERVAL '45 minutes', NULL,
        CURRENT_TIMESTAMP - INTERVAL '90 minutes', CURRENT_TIMESTAMP - INTERVAL '45 minutes'
    ),
    (
        'ASN-SEED-06', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-09'), NULL, NULL,
        '2026', 'SD-SEED-2026', 3, 'GAL-MAIN', 'Galle Southern Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-110'), 'IN_TRANSIT', 'HIGH',
        'Coastal van route to Hikkaduwa.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '110 minutes',
        CURRENT_TIMESTAMP - INTERVAL '50 minutes', NULL,
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '50 minutes'
    ),
    (
        'ASN-SEED-07', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-10'), NULL, NULL,
        '2010', 'SD-SEED-2010', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'DELIVERED', 'NORMAL',
        'Completed with digital signature.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '4 hours 40 minutes',
        CURRENT_TIMESTAMP - INTERVAL '3 hours 30 minutes', CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    (
        'ASN-SEED-08', 'TRANSFER',
        NULL, NULL, (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-02'), NULL,
        '2006', 'SD-SEED-2006', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'IN_TRANSIT', 'NORMAL',
        'Colombo to Kandy inter-branch transfer linehaul.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours 45 minutes',
        CURRENT_TIMESTAMP - INTERVAL '3 hours', NULL,
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    (
        'ASN-SEED-09', 'RETURN',
        NULL, NULL, NULL, (SELECT id FROM return_tasks WHERE return_code = 'RTS-SEED-01'),
        '2015', 'SD-SEED-2015', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'ASSIGNED', 'NORMAL',
        'Return parcel to Artisan Crafts LK.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '12 hours', NULL, NULL, NULL,
        CURRENT_TIMESTAMP - INTERVAL '12 hours', CURRENT_TIMESTAMP - INTERVAL '12 hours'
    ),
    (
        'ASN-SEED-10', 'DELIVERY',
        NULL, (SELECT id FROM delivery_jobs WHERE job_code = 'JOB-SEED-14'), NULL, NULL,
        '2014', 'SD-SEED-2014', 1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-103'), 'FAILED', 'HIGH',
        'Escalated after 3 failed attempts.', 'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '5 days',
        CURRENT_TIMESTAMP - INTERVAL '4 days', CURRENT_TIMESTAMP - INTERVAL '5 hours',
        CURRENT_TIMESTAMP - INTERVAL '5 days', CURRENT_TIMESTAMP - INTERVAL '5 hours'
    )
ON CONFLICT (assignment_code) DO NOTHING;

-- 9. Reassignment History (guarded by assignment_id + reason)
INSERT INTO courier_assignment_history (
    assignment_id, from_courier_id, from_courier_name,
    to_courier_id, to_courier_name, reason, assigned_by, recorded_at
)
SELECT
    a.id,
    (SELECT id FROM couriers WHERE courier_code = 'CR-108'),
    'Dilshan Jayawardena',
    (SELECT id FROM couriers WHERE courier_code = 'CR-107'),
    'Nuwan Perera',
    'Reassigned to Van courier due to high-value COD electronics parcel.',
    'Colombo Central Dispatcher',
    CURRENT_TIMESTAMP - INTERVAL '90 minutes'
FROM courier_assignments a
WHERE a.assignment_code = 'ASN-SEED-05'
  AND NOT EXISTS (
      SELECT 1 FROM courier_assignment_history h WHERE h.assignment_id = a.id
  );

-- 10. Delivery Attempts (3 failed attempts on JOB-SEED-14 + success attempts on delivered jobs)
INSERT INTO delivery_attempts (
    delivery_job_id, assignment_id, order_id, tracking_number,
    attempt_number, outcome, failure_reason, notes,
    courier_id, courier_code, courier_name, attempted_at
)
SELECT
    j.id,
    (SELECT id FROM courier_assignments WHERE assignment_code = 'ASN-SEED-10'),
    j.order_id, j.tracking_number,
    v.attempt_no, 'FAILED', v.reason, v.note,
    c.id, c.courier_code, c.name, v.ts
FROM delivery_jobs j
JOIN couriers c ON c.courier_code = 'CR-103'
CROSS JOIN (
    VALUES
        (1, 'RECIPIENT_UNAVAILABLE', 'Gate locked; left delivery attempt notice.', CURRENT_TIMESTAMP - INTERVAL '3 days'),
        (2, 'PHONE_UNREACHABLE', 'Called 3 times; recipient phone switched off.', CURRENT_TIMESTAMP - INTERVAL '2 days'),
        (3, 'RECIPIENT_UNAVAILABLE', 'Final attempt failed; escalated for dispatcher decision.', CURRENT_TIMESTAMP - INTERVAL '5 hours')
) AS v(attempt_no, reason, note, ts)
WHERE j.job_code = 'JOB-SEED-14'
  AND NOT EXISTS (
      SELECT 1 FROM delivery_attempts da
      WHERE da.delivery_job_id = j.id AND da.attempt_number = v.attempt_no
  );

INSERT INTO delivery_attempts (
    delivery_job_id, assignment_id, order_id, tracking_number,
    attempt_number, outcome, failure_reason, notes,
    courier_id, courier_code, courier_name, attempted_at
)
SELECT
    j.id, NULL, j.order_id, j.tracking_number,
    1, 'SUCCESS', NULL, 'Delivered cleanly on first attempt.',
    COALESCE(j.assigned_courier_id, (SELECT id FROM couriers WHERE courier_code = 'CR-101')),
    COALESCE(j.assigned_courier_code, 'CR-101'),
    COALESCE(j.assigned_courier_name, 'Kamal Silva'),
    COALESCE(j.delivered_at, CURRENT_TIMESTAMP)
FROM delivery_jobs j
WHERE j.job_code IN ('JOB-SEED-10', 'JOB-SEED-11', 'JOB-SEED-12', 'JOB-SEED-13', 'JOB-SEED-16')
  AND NOT EXISTS (
      SELECT 1 FROM delivery_attempts da
      WHERE da.delivery_job_id = j.id AND da.attempt_number = 1
  );

-- 11. Proofs of Delivery (1-to-1 per DELIVERED job)
INSERT INTO proofs_of_delivery (
    delivery_job_id, assignment_id, order_id, tracking_number, parcel_reference,
    recipient_name, proof_type, signature_reference, photo_evidence_reference, otp_reference,
    courier_id, courier_code, courier_name, delivered_at, notes, created_at
)
SELECT
    j.id,
    CASE WHEN j.job_code = 'JOB-SEED-10'
         THEN (SELECT id FROM courier_assignments WHERE assignment_code = 'ASN-SEED-07')
         ELSE NULL
    END,
    j.order_id, j.tracking_number, 'PCL-' || j.tracking_number,
    j.recipient_name,
    CASE j.job_code
        WHEN 'JOB-SEED-12' THEN 'PHOTO'
        WHEN 'JOB-SEED-13' THEN 'OTP'
        ELSE 'SIGNATURE'
    END,
    'SIG-' || j.tracking_number,
    CASE WHEN j.job_code = 'JOB-SEED-12' THEN 'https://cdn.swiftdrop.local/pod/sd-seed-2012.jpg' ELSE NULL END,
    CASE WHEN j.job_code = 'JOB-SEED-13' THEN 'OTP-884192' ELSE NULL END,
    COALESCE(j.assigned_courier_id, (SELECT id FROM couriers WHERE courier_code = 'CR-101')),
    COALESCE(j.assigned_courier_code, 'CR-101'),
    COALESCE(j.assigned_courier_name, 'Kamal Silva'),
    COALESCE(j.delivered_at, CURRENT_TIMESTAMP),
    'Verified recipient handover.',
    COALESCE(j.delivered_at, CURRENT_TIMESTAMP)
FROM delivery_jobs j
WHERE j.job_code IN ('JOB-SEED-10', 'JOB-SEED-11', 'JOB-SEED-12', 'JOB-SEED-13', 'JOB-SEED-16')
ON CONFLICT (delivery_job_id) DO NOTHING;

-- 12. Parcel Custody Records
INSERT INTO parcel_custody_records (
    custody_code, order_id, tracking_number, parcel_reference,
    manifest_id, manifest_reference, return_task_id, event_type,
    responsible_branch_id, responsible_branch_code, responsible_branch_name,
    responsible_courier_id, responsible_courier_code, responsible_courier_name,
    responsible_employee_id, responsible_employee_name,
    handover_timestamp, notes, created_at
) VALUES
    (
        'CUS-SEED-01', '2006', 'SD-SEED-2006', 'PCL-SEED-2006',
        (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-02'), 'TRN-SEED-02', NULL,
        'MANIFEST_HANDOVER_DEPARTURE',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-102'), 'CR-102', 'Sunil Wickramasinghe',
        'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '3 hours', 'Sealed transfer van departed Colombo Central for Kandy.',
        CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    (
        'CUS-SEED-02', '2011', 'SD-SEED-2011', 'PCL-SEED-2011',
        (SELECT id FROM transfer_manifests WHERE manifest_code = 'TRN-SEED-03'), 'TRN-SEED-03', NULL,
        'DESTINATION_BRANCH_RECEIPT',
        2, 'KDY-MAIN', 'Kandy Regional Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-105'), 'CR-105', 'Mahesh Alwis',
        'dispatcher-kdy', 'Kandy Hub Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '4 days', 'Parcel scanned and received intact at Kandy Regional Hub.',
        CURRENT_TIMESTAMP - INTERVAL '4 days'
    ),
    (
        'CUS-SEED-03', '2014', 'SD-SEED-2014', 'PCL-SEED-2014',
        NULL, NULL, NULL, 'EXCEPTION_REPORTED',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-103'), 'CR-103', 'Kasun Dias',
        'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '5 hours', 'Max delivery attempts exceeded; parcel returned to hub cage.',
        CURRENT_TIMESTAMP - INTERVAL '5 hours'
    ),
    (
        'CUS-SEED-04', '2015', 'SD-SEED-2015', 'PCL-SEED-2015',
        NULL, NULL, (SELECT id FROM return_tasks WHERE return_code = 'RTS-SEED-01'),
        'RTS_COURIER_HANDOVER',
        1, 'CMB-CENTRAL', 'Colombo Central Hub',
        (SELECT id FROM couriers WHERE courier_code = 'CR-101'), 'CR-101', 'Kamal Silva',
        'dispatcher-cmb', 'Colombo Central Dispatcher',
        CURRENT_TIMESTAMP - INTERVAL '12 hours', 'RTS parcel handed over to courier for return to Artisan Crafts LK.',
        CURRENT_TIMESTAMP - INTERVAL '12 hours'
    )
ON CONFLICT (custody_code) DO NOTHING;
