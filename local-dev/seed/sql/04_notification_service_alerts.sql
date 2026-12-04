-- =============================================================================
-- SwiftDrop Development Seed: 04 - Operational Notifications (swiftdrop_notification)
-- Idempotent (ON CONFLICT (notification_code) DO NOTHING). Never deletes data.
-- =============================================================================

INSERT INTO notifications (
    notification_code, event_id, event_type, notification_type, channel,
    recipient_user_id, recipient_email, recipient_name,
    tracking_number, order_id, title, message, status, attempt_count,
    read_at, sent_at, created_at, updated_at
) VALUES
    (
        'NTF-SEED-01', 'evt-seed-001', 'DISPATCH_EXCEPTION_ESCALATED', 'EXCEPTION_ALERT', 'IN_APP',
        NULL, 'dispatcher@swiftdrop.lk', 'Colombo Central Dispatcher',
        'SD-SEED-2014', '2014',
        'Exception Escalation: Max Attempts Reached',
        'Order SD-SEED-2014 (Roshan Mendis, Wattala) reached 3 failed delivery attempts and requires a dispatcher decision.',
        'SENT', 1, NULL, CURRENT_TIMESTAMP - INTERVAL '4 hours',
        CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '4 hours'
    ),
    (
        'NTF-SEED-02', 'evt-seed-002', 'ORDER_URGENT_QUEUED', 'DISPATCH_ALERT', 'IN_APP',
        NULL, 'dispatcher@swiftdrop.lk', 'Colombo Central Dispatcher',
        'SD-SEED-2007', '2007',
        'Urgent Inter-Branch Arrival Ready for Dispatch',
        'Parcel SD-SEED-2007 from Kandy Spice House has arrived at Colombo Central Hub and is awaiting courier assignment.',
        'SENT', 1, NULL, CURRENT_TIMESTAMP - INTERVAL '3 hours',
        CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '3 hours'
    ),
    (
        'NTF-SEED-03', 'evt-seed-003', 'TRANSFER_MANIFEST_DEPARTED', 'TRANSFER_UPDATE', 'IN_APP',
        NULL, 'dispatcher@swiftdrop.lk', 'Colombo Central Dispatcher',
        'SD-SEED-2006', '2006',
        'Transfer Manifest TRN-SEED-02 Departed',
        'Sunil Wickramasinghe (CR-102) departed Colombo Central Hub with manifest TRN-SEED-02 bound for Kandy Regional Hub.',
        'SENT', 1, NULL, CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '2 hours'
    ),
    (
        'NTF-SEED-04', 'evt-seed-004', 'DELIVERY_COMPLETED', 'DELIVERY_UPDATE', 'IN_APP',
        NULL, 'dispatcher@swiftdrop.lk', 'Colombo Central Dispatcher',
        'SD-SEED-2010', '2010',
        'Delivery Completed with Signature POD',
        'Kamal Silva (CR-101) completed delivery of SD-SEED-2010 to Priyantha Gunawardena at Horton Place.',
        'SENT', 1, CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP - INTERVAL '2 hours',
        CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour'
    )
ON CONFLICT (notification_code) DO NOTHING;
