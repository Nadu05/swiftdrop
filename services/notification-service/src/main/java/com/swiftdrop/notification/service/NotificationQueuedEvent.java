package com.swiftdrop.notification.service;

/**
 * Internal Spring application event published when a notification record is
 * persisted as PENDING and ready for asynchronous SMTP delivery after commit.
 */
public record NotificationQueuedEvent(
        Long notificationId,
        String notificationCode,
        String correlationId
) {
}
