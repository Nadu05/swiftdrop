import { dispatchApi, type AssignmentRecordDto } from '@/api/services/dispatch.api';
import { normalizePriority } from '@/components/dispatcher/formatUtils';
import type { AssignmentRecord, AssignmentStatus } from './types';

function normalizeVehicle(value?: string): 'Motorcycle' | 'Van' | 'Bicycle' {
  if (value === 'Van' || value === 'Bicycle') return value;
  return 'Motorcycle';
}

function normalizeAssignmentStatus(value?: string): AssignmentStatus {
  switch (value) {
    case 'ASSIGNED':
    case 'ACCEPTED':
    case 'IN_TRANSIT':
    case 'DELIVERED':
    case 'FAILED':
    case 'REASSIGNED':
      return value;
    case 'PICKED_UP':
    case 'BRANCH_RECEIVED':
      return 'DELIVERED';
    case 'PENDING_DISPATCHER_DECISION':
    case 'RETURN_TO_SENDER':
    case 'RETURNED_TO_SENDER':
    case 'CANCELLED':
      return 'FAILED';
    default:
      return 'ASSIGNED';
  }
}

export function mapAssignmentDto(dto: AssignmentRecordDto): AssignmentRecord {
  const assignmentCode = String(dto.assignmentId || dto.assignmentCode || dto.id || '');
  return {
    assignmentId: assignmentCode,
    orderId: String(dto.orderId ?? ''),
    trackingNumber: dto.trackingNumber || '—',
    courier: {
      id: String(dto.courier?.id ?? dto.courierId ?? ''),
      code: dto.courier?.code || String(dto.courier?.id ?? dto.courierId ?? '—'),
      name: dto.courier?.name || 'Unassigned Courier',
      phone: dto.courier?.phone || '—',
      vehicle: normalizeVehicle(dto.courier?.vehicle),
    },
    recipient: {
      name: dto.recipient?.name || 'Recipient',
      phone: dto.recipient?.phone || '—',
      address: dto.recipient?.address || '—',
      city: dto.recipient?.city || '—',
    },
    merchantName: dto.merchantName || 'Customer / Merchant',
    assignedDate: dto.assignedDate || dto.assignedAt || new Date().toISOString(),
    deliveryStatus: normalizeAssignmentStatus(dto.deliveryStatus || dto.status),
    priority: normalizePriority(dto.priority),
    deliveryAttempts: Number(dto.deliveryAttempts ?? 0),
    notes: dto.notes,
    history: (dto.history || []).map((entry) => ({
      id: String(entry.id),
      timestamp: entry.timestamp,
      fromCourierName: entry.fromCourierName,
      toCourierName: entry.toCourierName || 'Assigned Courier',
      reason: entry.reason || 'Assigned',
      assignedBy: entry.assignedBy || 'Dispatcher',
    })),
  };
}

export async function getAssignments(): Promise<AssignmentRecord[]> {
  const list = await dispatchApi.getAssignments();
  return list.map(mapAssignmentDto);
}
