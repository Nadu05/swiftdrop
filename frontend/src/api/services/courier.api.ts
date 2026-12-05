import { dispatchApi, type CourierProfileDto, type DeliveryJobDto } from '@/api/services/dispatch.api';
import type {
  CourierAvailabilityStatus,
  CourierJob,
  CourierJobPriority,
  CourierJobStatus,
  CourierProfile,
  FailedDeliveryInput,
  ProofOfDeliveryInput,
  ProofOfDeliveryType,
} from '@/types/courier.types';

function normalizeVehicleType(value?: string): CourierProfile['vehicleType'] {
  if (value === 'Van' || value === 'Bicycle') return value;
  return 'Motorcycle';
}

function normalizeAvailabilityStatus(value?: string): CourierAvailabilityStatus {
  if (value === 'BUSY' || value === 'ON_BREAK' || value === 'OFFLINE') return value;
  return 'AVAILABLE';
}

function normalizeJobStatus(value?: string): CourierJobStatus {
  switch (value) {
    case 'ASSIGNED':
    case 'ACCEPTED':
    case 'IN_TRANSIT':
    case 'DELIVERED':
    case 'FAILED':
      return value;
    case 'PENDING_DISPATCHER_DECISION':
    case 'RETURN_TO_SENDER':
    case 'RETURNED_TO_SENDER':
    case 'CANCELLED':
      return 'FAILED';
    default:
      return 'ASSIGNED';
  }
}

function normalizePriority(value?: string): CourierJobPriority {
  if (value === 'URGENT' || value === 'HIGH') return value;
  if (value === 'EXPRESS') return 'URGENT';
  return 'NORMAL';
}

function normalizePodType(value?: string): ProofOfDeliveryType {
  if (value === 'SIGNATURE' || value === 'PHOTO') return value;
  return 'OTP';
}

export function mapCourierProfileDto(dto: CourierProfileDto): CourierProfile {
  return {
    id: String(dto.id),
    courierCode: dto.courierCode || String(dto.id),
    name: dto.name,
    phone: dto.phone || '—',
    email: dto.email || '',
    vehicleType: normalizeVehicleType(dto.vehicleType),
    vehiclePlate: dto.vehiclePlate || '—',
    branchName: dto.branchName || '—',
    zone: dto.zone || '—',
    rating: dto.rating != null ? Number(dto.rating) : null,
    maxCapacity: dto.maxCapacity ? Number(dto.maxCapacity) : null,
    status: normalizeAvailabilityStatus(dto.status),
    activeDeliveries: dto.activeDeliveries,
    completedToday: dto.completedToday,
    totalCompletedLifetime: dto.totalCompletedLifetime,
  };
}

export function mapDeliveryJobDtoToCourierJob(dto: DeliveryJobDto): CourierJob {
  const isPickup = dto.taskType === 'PICKUP' || Boolean(dto.jobCode?.startsWith('PKP-'));
  const assignmentKey = String(dto.assignmentId ?? dto.assignmentCode ?? dto.id);
  const weightKg = Number(dto.parcel?.weightKg ?? dto.parcelInfo?.weightKg ?? 0);
  const category =
    dto.parcelInfo?.category || dto.parcel?.description || (isPickup ? 'Courier Pickup' : 'Standard Parcel');
  const handlingNotes = dto.parcel?.notes || dto.parcelInfo?.notes;

  return {
    assignmentId: assignmentKey,
    jobCode: dto.jobCode,
    taskType: isPickup ? 'PICKUP' : 'DELIVERY',
    batchId: dto.batchId,
    batchCode: dto.batchCode,
    orderId: String(dto.orderId ?? ''),
    trackingNumber: dto.trackingNumber || '',
    status: normalizeJobStatus(dto.status),
    priority: normalizePriority(dto.priority),
    merchantName: dto.merchantName || dto.senderName || '—',
    pickupAddress: dto.pickupAddress || dto.branchName || '—',
    recipient: {
      name: dto.recipient?.name || dto.recipientName || '—',
      phone: dto.recipient?.phone || dto.recipientPhone || '—',
      address: dto.recipient?.address || dto.dropoffAddress || '—',
      city: dto.recipient?.city || dto.dropoffCity || '—',
    },
    parcel: {
      category,
      weightKg: Number.isFinite(weightKg) ? weightKg : 0,
      handlingNotes: handlingNotes || undefined,
    },
    distanceKm: Number(dto.distanceKm ?? 0),
    // deliveryFee is the customer's shipping charge, not the courier's pay, so it is not a fallback here.
    payoutLkr: dto.payoutLkr != null ? Number(dto.payoutLkr) : null,
    assignedAt: dto.assignedAt || dto.createdAt || undefined,
    pickedUpAt: dto.pickedUpAt,
    completedAt: dto.completedAt || dto.deliveredAt,
    attemptCount: dto.attemptCount ?? dto.attempts?.length ?? 0,
    maxAttempts: dto.maxAttempts ?? 3,
    attempts: dto.attempts,
    codAmount: dto.codAmount,
    paymentMethod: dto.paymentMethod,
    proofOfDelivery: dto.proofOfDelivery
      ? {
          type: normalizePodType(dto.proofOfDelivery.type),
          receivedBy: dto.proofOfDelivery.receivedBy || 'Recipient',
          reference:
            dto.proofOfDelivery.reference ||
            dto.proofOfDelivery.otpReference ||
            dto.proofOfDelivery.signatureReference ||
            dto.proofOfDelivery.photoEvidenceReference ||
            '',
        }
      : undefined,
    failure: dto.failure
      ? {
          reason: dto.failure.reason || 'Delivery failed',
          notes: dto.failure.notes || '',
        }
      : undefined,
  };
}

export async function getMyCourierProfile(): Promise<CourierProfile> {
  const dto = await dispatchApi.getMyCourierProfile();
  return mapCourierProfileDto(dto);
}

export async function setMyAvailability(
  online: boolean,
  explicitStatus?: CourierAvailabilityStatus
): Promise<CourierProfile> {
  const dto = await dispatchApi.updateMyAvailability({
    online,
    status: explicitStatus ?? (online ? 'AVAILABLE' : 'OFFLINE'),
  });
  return mapCourierProfileDto(dto);
}

export async function getMyJobs(): Promise<CourierJob[]> {
  const list = await dispatchApi.getMyAssignments();
  return list.map(mapDeliveryJobDtoToCourierJob);
}

export async function acceptJob(assignmentId: string): Promise<CourierJob> {
  const dto = await dispatchApi.acceptMyAssignment(assignmentId);
  return mapDeliveryJobDtoToCourierJob(dto);
}

export async function markPickedUp(assignmentId: string): Promise<CourierJob> {
  const dto = await dispatchApi.pickupMyAssignment(assignmentId);
  return mapDeliveryJobDtoToCourierJob(dto);
}

export async function completeDelivery(
  assignmentId: string,
  pod: ProofOfDeliveryInput
): Promise<CourierJob> {
  const dto = await dispatchApi.deliverMyAssignment(assignmentId, pod);
  return mapDeliveryJobDtoToCourierJob(dto);
}

export async function reportFailedDelivery(
  assignmentId: string,
  input: FailedDeliveryInput
): Promise<CourierJob> {
  const dto = await dispatchApi.failMyAssignment(assignmentId, input);
  return mapDeliveryJobDtoToCourierJob(dto);
}
