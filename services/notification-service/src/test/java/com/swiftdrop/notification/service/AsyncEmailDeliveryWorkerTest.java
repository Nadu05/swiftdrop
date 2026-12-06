package com.swiftdrop.notification.service;

import com.swiftdrop.notification.config.CorrelationIdHolder;
import com.swiftdrop.notification.entity.NotificationEntity;
import com.swiftdrop.notification.exception.NotificationDeliveryException;
import com.swiftdrop.notification.repository.NotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.MDC;

import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AsyncEmailDeliveryWorkerTest {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private NotificationSenderPort senderPort;

    private AsyncEmailDeliveryWorker worker;

    @BeforeEach
    void setUp() {
        // Zero backoff in unit tests for fast, deterministic execution
        worker = new AsyncEmailDeliveryWorker(notificationRepository, senderPort, 3, 0L);
        lenient().when(notificationRepository.save(any(NotificationEntity.class)))
                .thenAnswer(inv -> inv.getArgument(0));
    }

    private NotificationEntity pendingNotification(Long id, String code) {
        NotificationEntity entity = new NotificationEntity();
        entity.setId(id);
        entity.setNotificationCode(code);
        entity.setNotificationType("ORDER_CONFIRMED");
        entity.setRecipientEmail("customer@swiftdrop.lk");
        entity.setTitle("Order Confirmed");
        entity.setMessage("Your parcel is confirmed.");
        entity.setCorrelationId("corr-async-1");
        entity.setStatus(NotificationEntity.STATUS_PENDING);
        entity.setAttemptCount(0);
        return entity;
    }

    @Test
    void deliverWithRetry_FirstAttemptSucceeds_MarksSent() {
        NotificationEntity entity = pendingNotification(10L, "NTF-100010");
        when(notificationRepository.findById(10L)).thenReturn(Optional.of(entity));

        NotificationEntity result = worker.deliverWithRetry(10L);

        assertThat(result).isNotNull();
        assertThat(result.getStatus()).isEqualTo(NotificationEntity.STATUS_SENT);
        assertThat(result.getAttemptCount()).isEqualTo(1);
        assertThat(result.getSentAt()).isNotNull();
        assertThat(result.getErrorMessage()).isNull();
        verify(senderPort, times(1)).send(entity);
    }

    @Test
    void deliverWithRetry_TransientFailuresThenSuccess_RetriesAndMarksSent() {
        NotificationEntity entity = pendingNotification(11L, "NTF-100011");
        when(notificationRepository.findById(11L)).thenReturn(Optional.of(entity));
        doThrow(new NotificationDeliveryException("SMTP temporary timeout"))
                .doThrow(new NotificationDeliveryException("SMTP connection reset"))
                .doNothing()
                .when(senderPort).send(entity);

        NotificationEntity result = worker.deliverWithRetry(11L);

        assertThat(result).isNotNull();
        assertThat(result.getStatus()).isEqualTo(NotificationEntity.STATUS_SENT);
        assertThat(result.getAttemptCount()).isEqualTo(3);
        assertThat(result.getSentAt()).isNotNull();
        assertThat(result.getErrorMessage()).isNull();
        verify(senderPort, times(3)).send(entity);
    }

    @Test
    void deliverWithRetry_AllAttemptsFail_MarksFailedWithErrorMessage() {
        NotificationEntity entity = pendingNotification(12L, "NTF-100012");
        when(notificationRepository.findById(12L)).thenReturn(Optional.of(entity));
        doThrow(new NotificationDeliveryException("535 Authentication failed"))
                .when(senderPort).send(entity);

        NotificationEntity result = worker.deliverWithRetry(12L);

        assertThat(result).isNotNull();
        assertThat(result.getStatus()).isEqualTo(NotificationEntity.STATUS_FAILED);
        assertThat(result.getAttemptCount()).isEqualTo(3);
        assertThat(result.getSentAt()).isNull();
        assertThat(result.getErrorMessage()).contains("535 Authentication failed");
        verify(senderPort, times(3)).send(entity);
    }

    @Test
    void onNotificationQueued_PropagatesCorrelationIdIntoMdcAndCleansUp() {
        NotificationEntity entity = pendingNotification(13L, "NTF-100013");
        when(notificationRepository.findById(13L)).thenReturn(Optional.of(entity));
        AtomicReference<String> capturedCorrId = new AtomicReference<>();
        doAnswer(inv -> {
            capturedCorrId.set(MDC.get(CorrelationIdHolder.MDC_KEY));
            return null;
        }).when(senderPort).send(entity);

        MDC.remove(CorrelationIdHolder.MDC_KEY);
        worker.onNotificationQueued(new NotificationQueuedEvent(13L, "NTF-100013", "corr-mdc-99"));

        assertThat(capturedCorrId.get()).isEqualTo("corr-mdc-99");
        assertThat(MDC.get(CorrelationIdHolder.MDC_KEY)).isNull();
    }
}
