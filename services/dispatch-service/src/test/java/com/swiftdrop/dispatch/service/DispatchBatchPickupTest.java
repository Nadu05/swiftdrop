package com.swiftdrop.dispatch.service;

import com.swiftdrop.dispatch.client.OrderServiceClient;
import com.swiftdrop.dispatch.client.OrderStatusTransitionPayload;
import com.swiftdrop.dispatch.dto.AssignBatchCourierRequest;
import com.swiftdrop.dispatch.dto.DeliveryJobDto;
import com.swiftdrop.dispatch.dto.PickupBatchSummaryDto;
import com.swiftdrop.dispatch.entity.CourierAssignment;
import com.swiftdrop.dispatch.entity.CourierProfileEntity;
import com.swiftdrop.dispatch.entity.DeliveryJob;
import com.swiftdrop.dispatch.entity.PickupTask;
import com.swiftdrop.dispatch.entity.enums.*;
import com.swiftdrop.dispatch.exception.DispatchValidationException;
import com.swiftdrop.dispatch.repository.*;
import com.swiftdrop.dispatch.security.DispatchUserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DispatchBatchPickupTest {

    @TempDir
    Path tempDir;

    @Mock
    private CourierProfileRepository courierRepository;
    @Mock
    private PickupTaskRepository pickupTaskRepository;
    @Mock
    private DeliveryJobRepository deliveryJobRepository;
    @Mock
    private CourierAssignmentRepository assignmentRepository;
    @Mock
    private DeliveryAttemptRepository attemptRepository;
    @Mock
    private ProofOfDeliveryRepository podRepository;
    @Mock
    private DeliveryExceptionRepository exceptionRepository;
    @Mock
    private OrderServiceClient orderServiceClient;
    @Mock
    private DispatchEventPublisher eventPublisher;

    private DispatchService dispatchService;
    private DispatchUserPrincipal dispatcher;
    private DispatchUserPrincipal vanCourierPrincipal;
    private CourierProfileEntity vanCourier;
    private CourierProfileEntity bikeCourier;

    @BeforeEach
    void setUp() {
        PodEvidenceStorageService podStorageService = new PodEvidenceStorageService(tempDir.toString());
        dispatchService = new DispatchService(
                courierRepository,
                pickupTaskRepository,
                deliveryJobRepository,
                assignmentRepository,
                attemptRepository,
                podRepository,
                exceptionRepository,
                orderServiceClient,
                podStorageService,
                eventPublisher
        );

        dispatcher = new DispatchUserPrincipal("disp-1", "disp1@swiftdrop.lk", List.of("DISPATCHER"), 1L);
        vanCourierPrincipal = new DispatchUserPrincipal("courier-102", "sunil.w@swiftdrop.lk", List.of("COURIER"), 1L);

        vanCourier = new CourierProfileEntity();
        vanCourier.setId(2L);
        vanCourier.setCourierCode("CR-102");
        vanCourier.setUserId("courier-102");
        vanCourier.setName("Sunil Wickramasinghe");
        vanCourier.setPhone("+94 71 987 6543");
        vanCourier.setEmail("sunil.w@swiftdrop.lk");
        vanCourier.setVehicleType(VehicleType.VAN);
        vanCourier.setVehiclePlate("WP CAS-4412");
        vanCourier.setBranchId(1L);
        vanCourier.setBranchCode("CMB-CENTRAL");
        vanCourier.setBranchName("Colombo Central Hub");
        vanCourier.setAvailabilityStatus(CourierAvailabilityStatus.AVAILABLE);
        vanCourier.setMaxCapacity(10);
        vanCourier.setCompletedToday(2);
        vanCourier.setTotalCompletedLifetime(100);

        bikeCourier = new CourierProfileEntity();
        bikeCourier.setId(4L);
        bikeCourier.setCourierCode("CR-104");
        bikeCourier.setUserId("courier-104");
        bikeCourier.setName("Saman Kumara");
        bikeCourier.setPhone("+94 75 444 1122");
        bikeCourier.setEmail("saman.k@swiftdrop.lk");
        bikeCourier.setVehicleType(VehicleType.BICYCLE);
        bikeCourier.setVehiclePlate("ECO-CYCLE-04");
        bikeCourier.setBranchId(1L);
        bikeCourier.setBranchCode("CMB-CENTRAL");
        bikeCourier.setBranchName("Colombo Central Hub");
        bikeCourier.setAvailabilityStatus(CourierAvailabilityStatus.AVAILABLE);
        bikeCourier.setMaxCapacity(6);
    }

    private PickupTask createBatchTask(Long id, String orderId, String tracking, String batchCode, BigDecimal weightKg, boolean sameBranch) {
        PickupTask t = new PickupTask();
        t.setId(id);
        t.setTaskCode("PKP-" + (10000 + id));
        t.setOrderId(orderId);
        t.setTrackingNumber(tracking);
        t.setBatchCode(batchCode);
        t.setPickupMethod(PickupMethod.COURIER_PICKUP);
        t.setStatus(PickupTaskStatus.PENDING_ASSIGNMENT);
        t.setPriority(DeliveryPriority.NORMAL);
        t.setOriginBranchId(1L);
        t.setOriginBranchCode("CMB-CENTRAL");
        t.setOriginBranchName("Colombo Central Hub");
        t.setDestinationBranchId(sameBranch ? 1L : 2L);
        t.setDestinationBranchCode(sameBranch ? "CMB-CENTRAL" : "KDY-MAIN");
        t.setDestinationBranchName(sameBranch ? "Colombo Central Hub" : "Kandy Regional Hub");
        t.setSameBranch(sameBranch);
        t.setMerchantName("Ceylon Organic Tea");
        t.setSenderName("Ceylon Organic Tea");
        t.setSenderPhone("+94 77 234 5678");
        t.setPickupAddress("142 Vauxhall Street, Colombo 02");
        t.setPickupCity("Colombo 02");
        t.setRecipientName("Customer " + id);
        t.setRecipientPhone("+94 77 000 000" + id);
        t.setDropoffAddress("Delivery Road " + id);
        t.setDropoffCity(sameBranch ? "Colombo" : "Kandy");
        t.setParcelCategory("Tea Box");
        t.setParcelSize("MEDIUM");
        t.setWeightKg(weightKg);
        t.setDeliveryFee(new BigDecimal("650.00"));
        t.setCodAmount(new BigDecimal("2500.00"));
        return t;
    }

    @Test
    void assignCourierToPickupBatch_AssignsAllTasksToOneCourierAndSyncsOrders() {
        String batchCode = "BCH-2026-10001";
        PickupTask t1 = createBatchTask(1L, "101", "SD-10001", batchCode, new BigDecimal("3.00"), true);
        PickupTask t2 = createBatchTask(2L, "102", "SD-10002", batchCode, new BigDecimal("4.00"), false);
        PickupTask t3 = createBatchTask(3L, "103", "SD-10003", batchCode, new BigDecimal("5.00"), true);

        when(pickupTaskRepository.findByBatchCodeIgnoreCaseOrderByIdAsc(batchCode))
                .thenReturn(List.of(t1, t2, t3));
        when(courierRepository.findByCourierCodeIgnoreCase("CR-102"))
                .thenReturn(Optional.of(vanCourier));
        when(assignmentRepository.countByCourierIdAndStatusIn(eq(2L), anyCollection()))
                .thenReturn(0L);
        when(assignmentRepository.existsByAssignmentCodeIgnoreCase(anyString())).thenReturn(false);
        when(assignmentRepository.save(any(CourierAssignment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(pickupTaskRepository.save(any(PickupTask.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courierRepository.save(any(CourierProfileEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        AssignBatchCourierRequest req = new AssignBatchCourierRequest("CR-102", "HIGH", "Bring large crates", "Merchant bulk dispatch");
        PickupBatchSummaryDto summary = dispatchService.assignCourierToPickupBatch(batchCode, req, dispatcher);

        assertEquals(batchCode, summary.getBatchCode());
        assertEquals(3, summary.getParcelCount());
        assertEquals(3, summary.getAssignedCount());
        assertEquals(0, summary.getPendingCount());
        assertEquals("ASSIGNED", summary.getStatus());
        assertEquals("CR-102", summary.getAssignedCourierCode());
        assertEquals(0, new BigDecimal("12.00").compareTo(summary.getTotalWeightKg()));

        verify(assignmentRepository, times(3)).save(argThat(a ->
                batchCode.equals(a.getBatchCode())
                        && a.getTaskType() == AssignmentTaskType.PICKUP
                        && "CR-102".equals(a.getCourier().getCourierCode())));
        verify(orderServiceClient, times(3)).notifyStatusTransition(
                anyString(),
                argThat(p -> "PICKUP_ASSIGNED".equals(p.getStatus())),
                eq("disp-1"),
                eq("DISPATCHER")
        );
    }

    @Test
    void assignCourierToPickupBatch_RejectsVehicleWhenTotalBatchWeightExceedsLimit() {
        String batchCode = "BCH-2026-10002";
        // Individual parcels are 4kg each (within Bicycle 5kg), but total batch weight is 8kg (> 5kg)!
        PickupTask t1 = createBatchTask(1L, "201", "SD-20001", batchCode, new BigDecimal("4.00"), true);
        PickupTask t2 = createBatchTask(2L, "202", "SD-20002", batchCode, new BigDecimal("4.00"), true);

        when(pickupTaskRepository.findByBatchCodeIgnoreCaseOrderByIdAsc(batchCode))
                .thenReturn(List.of(t1, t2));
        when(courierRepository.findByCourierCodeIgnoreCase("CR-104"))
                .thenReturn(Optional.of(bikeCourier));
        when(assignmentRepository.countByCourierIdAndStatusIn(eq(4L), anyCollection()))
                .thenReturn(0L);

        AssignBatchCourierRequest req = new AssignBatchCourierRequest("CR-104", null, null, null);
        DispatchValidationException ex = assertThrows(
                DispatchValidationException.class,
                () -> dispatchService.assignCourierToPickupBatch(batchCode, req, dispatcher)
        );

        assertEquals("COURIER_VEHICLE_WEIGHT_EXCEEDED", ex.getErrorCode());
        verify(assignmentRepository, never()).save(any());
    }

    @Test
    void courierAcceptAndMarkPickupBatchPickedUp_ProcessesAllParcelsInOneStop() {
        String batchCode = "BCH-2026-10003";
        PickupTask t1 = createBatchTask(1L, "301", "SD-30001", batchCode, new BigDecimal("2.00"), true);
        t1.setStatus(PickupTaskStatus.ASSIGNED);
        PickupTask t2 = createBatchTask(2L, "302", "SD-30002", batchCode, new BigDecimal("3.00"), false);
        t2.setStatus(PickupTaskStatus.ASSIGNED);

        CourierAssignment a1 = new CourierAssignment();
        a1.setId(11L);
        a1.setAssignmentCode("ASN-3001");
        a1.setTaskType(AssignmentTaskType.PICKUP);
        a1.setPickupTask(t1);
        a1.setBatchCode(batchCode);
        a1.setOrderId("301");
        a1.setTrackingNumber("SD-30001");
        a1.setBranchId(1L);
        a1.setBranchCode("CMB-CENTRAL");
        a1.setBranchName("Colombo Central Hub");
        a1.setCourier(vanCourier);
        a1.setStatus(AssignmentStatus.ASSIGNED);

        CourierAssignment a2 = new CourierAssignment();
        a2.setId(12L);
        a2.setAssignmentCode("ASN-3002");
        a2.setTaskType(AssignmentTaskType.PICKUP);
        a2.setPickupTask(t2);
        a2.setBatchCode(batchCode);
        a2.setOrderId("302");
        a2.setTrackingNumber("SD-30002");
        a2.setBranchId(1L);
        a2.setBranchCode("CMB-CENTRAL");
        a2.setBranchName("Colombo Central Hub");
        a2.setCourier(vanCourier);
        a2.setStatus(AssignmentStatus.ASSIGNED);

        when(courierRepository.findByUserId("courier-102")).thenReturn(Optional.of(vanCourier));
        when(assignmentRepository.findByCourierIdAndBatchCodeIgnoreCaseOrderByIdAsc(2L, batchCode))
                .thenReturn(List.of(a1, a2));
        when(assignmentRepository.save(any(CourierAssignment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(pickupTaskRepository.save(any(PickupTask.class))).thenAnswer(inv -> inv.getArgument(0));
        when(courierRepository.save(any(CourierProfileEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(deliveryJobRepository.existsByOrderId("301")).thenReturn(false);

        // Step 1: Courier accepts entire batch
        List<DeliveryJobDto> accepted = dispatchService.acceptPickupBatch(batchCode, vanCourierPrincipal);
        assertEquals(2, accepted.size());
        assertEquals("ACCEPTED", accepted.get(0).getStatus());
        assertEquals("ACCEPTED", accepted.get(1).getStatus());
        assertEquals(batchCode, accepted.get(0).getBatchCode());

        // Step 2: Courier confirms all parcels picked up in one stop
        List<DeliveryJobDto> pickedUp = dispatchService.markPickupBatchPickedUp(batchCode, vanCourierPrincipal);
        assertEquals(2, pickedUp.size());
        assertEquals(PickupTaskStatus.PICKED_UP, t1.getStatus());
        assertEquals(PickupTaskStatus.PICKED_UP, t2.getStatus());
        assertEquals(AssignmentStatus.DELIVERED, a1.getStatus());
        assertEquals(AssignmentStatus.DELIVERED, a2.getStatus());
        assertEquals(4, vanCourier.getCompletedToday()); // 2 + 2 parcels

        // Same-branch parcel (301) auto-creates a last-mile DeliveryJob
        verify(deliveryJobRepository, times(1)).save(argThat((DeliveryJob j) -> "301".equals(j.getOrderId())));
        // Inter-branch parcel (302) notifies AT_ORIGIN_BRANCH for transfer manifest
        verify(orderServiceClient, times(1)).notifyStatusTransition(
                eq("302"),
                argThat((OrderStatusTransitionPayload p) -> "AT_ORIGIN_BRANCH".equals(p.getStatus())),
                eq("courier-102"),
                eq("COURIER")
        );
    }
}
