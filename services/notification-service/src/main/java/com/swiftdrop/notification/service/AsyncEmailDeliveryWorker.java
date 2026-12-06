package com.swiftdrop.notification.service;

import com.swiftdrop.notification.config.AsyncMailConfig;
import com.swiftdrop.notification.config.CorrelationIdHolder;
import com.swiftdrop.notification.entity.NotificationEntity;
import com.swiftdrop.notification.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.Optional;

/**
 * Asynchronous SMTP delivery worker executed on {@value AsyncMailConfig#MAIL_EXECUTOR_BEAN}.
 *
 * <p>Triggered via {@link TransactionalEventListener} after the notification's
 * {@code PENDING} row has committed so worker threads never observe uncommitted rows.
 * Performs bounded retries with exponential backoff before marking the record {@code FAILED}.</p>
 */
@Component
public class AsyncEmailDeliveryWorker {

    private static final Logger log = LoggerFactory.getLogger(AsyncEmailDeliveryWorker.class);

    private final NotificationRepository notificationRepository;
    private final NotificationSenderPort senderPort;
    private final int maxRetryAttempts;
    private final long retryInitialBackoffMs;

    @Autowired
    public AsyncEmailDeliveryWorker(
            NotificationRepository notificationRepository,
            NotificationSenderPort senderPort,
            @Value("${app.mail.async.max-retry-attempts:3}") int maxRetryAttempts,
            @Value("${app.mail.async.retry-initial-backoff-ms:1000}") long retryInitialBackoffMs) {
        this.notificationRepository = notificationRepository;
        this.senderPort = senderPort;
        this.maxRetryAttempts = Math.max(1, maxRetryAttempts);
        this.retryInitialBackoffMs = Math.max(0L, retryInitialBackoffMs);
    }

    @Async(AsyncMailConfig.MAIL_EXECUTOR_BEAN)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotificationQueued(NotificationQueuedEvent event) {
        if (event == null || event.notificationId() == null) {
            return;
        }
        String previousCorr = MDC.get(CorrelationIdHolder.MDC_KEY);
        if (event.correlationId() != null && !event.correlationId().isBlank()) {
            MDC.put(CorrelationIdHolder.MDC_KEY, event.correlationId());
        }
        try {
            deliverWithRetry(event.notificationId());
        } finally {
            if (previousCorr != null) {
                MDC.put(CorrelationIdHolder.MDC_KEY, previousCorr);
            } else {
                MDC.remove(CorrelationIdHolder.MDC_KEY);
            }
        }
    }

    public NotificationEntity deliverWithRetry(Long notificationId) {
        Optional<NotificationEntity> found = notificationRepository.findById(notificationId);
        if (found.isEmpty()) {
            log.warn("Async email delivery skipped: notification id={} not found", notificationId);
            return null;
        }

        NotificationEntity entity = found.get();
        RuntimeException lastFailure = null;

        for (int attempt = 1; attempt <= maxRetryAttempts; attempt++) {
            entity.setAttemptCount(entity.getAttemptCount() + 1);
            try {
                senderPort.send(entity);
                entity.setStatus(NotificationEntity.STATUS_SENT);
                entity.setSentAt(LocalDateTime.now());
                entity.setErrorMessage(null);
                NotificationEntity saved = notificationRepository.save(entity);
                log.info("[corr={}] Async email delivered [{}] on attempt {}/{}",
                        entity.getCorrelationId(),
                        entity.getNotificationCode(),
                        attempt,
                        maxRetryAttempts);
                return saved;
            } catch (RuntimeException ex) {
                lastFailure = ex;
                log.warn("[corr={}] Async email attempt {}/{} failed for [{}]: {}",
                        entity.getCorrelationId(),
                        attempt,
                        maxRetryAttempts,
                        entity.getNotificationCode(),
                        ex.getMessage());

                if (attempt < maxRetryAttempts && retryInitialBackoffMs > 0) {
                    long delayMs = retryInitialBackoffMs * (1L << (attempt - 1));
                    try {
                        Thread.sleep(delayMs);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
        }

        String errorMsg = lastFailure != null && lastFailure.getMessage() != null
                ? lastFailure.getMessage()
                : "SMTP delivery failed after " + maxRetryAttempts + " attempts";
        entity.setStatus(NotificationEntity.STATUS_FAILED);
        entity.setErrorMessage(truncate(errorMsg, 950));
        NotificationEntity failedSaved = notificationRepository.save(entity);
        log.error("[corr={}] Async email permanently marked FAILED [{}] after {} attempts: {}",
                failedSaved.getCorrelationId(),
                failedSaved.getNotificationCode(),
                maxRetryAttempts,
                failedSaved.getErrorMessage());
        return failedSaved;
    }

    private String truncate(String s, int maxLen) {
        if (s == null) return null;
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }
}
