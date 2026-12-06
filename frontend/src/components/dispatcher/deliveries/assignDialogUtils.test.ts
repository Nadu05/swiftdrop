import { describe, it, expect } from 'vitest';
import { resolveAssignDialogPresentation } from './assignDialogUtils';

describe('resolveAssignDialogPresentation', () => {
  it('shows Assign Pickup Courier title and Pickup Location with pickupAddress and city for pickup tasks', () => {
    const pickupOrder = {
      orderId: '2',
      trackingNumber: 'SD-52711',
      pickupTaskId: 2,
      taskCode: 'PKP-10002',
      taskType: 'PICKUP' as const,
      branchId: 3,
      pickupAddress: '45 Chatham Street',
      deliveryAddress: '3fregerb',
      city: 'Colombo 01 - Fort',
      recipientName: 'fvfbdgb',
      recipientPhone: '+94771112222',
      merchantName: 'Nimal Perer',
      orderDate: '2026-11-19T10:00:00Z',
      priority: 'NORMAL' as const,
      parcelInfo: {
        weightKg: 0.5,
        packageType: 'charger',
      },
    };

    const presentation = resolveAssignDialogPresentation(pickupOrder);
    expect(presentation.title).toBe('Assign Pickup Courier');
    expect(presentation.locationLabel).toBe('Pickup Location');
    expect(presentation.locationValue).toBe('45 Chatham Street (Colombo 01 - Fort)');
  });

  it('shows Assign Courier title and Destination with deliveryAddress and city for delivery jobs', () => {
    const deliveryOrder = {
      orderId: '2',
      trackingNumber: 'SD-52711',
      deliveryJobId: 10,
      taskCode: 'DLV-20002',
      taskType: 'DELIVERY' as const,
      branchId: 5,
      pickupAddress: '45 Chatham Street',
      deliveryAddress: '12 Galle Road',
      city: 'Colombo 03',
      recipientName: 'fvfbdgb',
      recipientPhone: '+94771112222',
      merchantName: 'Nimal Perera',
      orderDate: '2026-11-19T10:00:00Z',
      priority: 'NORMAL' as const,
      parcelInfo: {
        weightKg: 0.5,
        packageType: 'charger',
      },
    };

    const presentation = resolveAssignDialogPresentation(deliveryOrder);
    expect(presentation.title).toBe('Assign Courier');
    expect(presentation.locationLabel).toBe('Destination');
    expect(presentation.locationValue).toBe('12 Galle Road (Colombo 03)');
  });
});
