import { describe, it, expect } from 'vitest';
import type { CourierProfileDto } from '@/api/services/dispatch.api';
import {
  calculateCourierSummaryMetrics,
  mapCourierProfileToFleetRecord,
} from './couriersApi';

describe('couriersApi', () => {
  describe('mapCourierProfileToFleetRecord', () => {
    it('maps a full CourierProfileDto including assigned orders and normalizes fields', () => {
      const dto: CourierProfileDto = {
        id: '101',
        courierCode: 'CR-101',
        name: 'Kamal Silva',
        phone: '+94771234567',
        email: 'kamal.silva@swiftdrop.lk',
        status: 'AVAILABLE',
        vehicleType: 'Van',
        vehiclePlate: 'WP-CAB-1234',
        zone: 'Colombo 07',
        branchName: 'Colombo Central Hub',
        activeDeliveries: 2,
        maxCapacity: 10,
        completedToday: 6,
        totalCompletedLifetime: 142,
        rating: 4.8,
        shiftStart: '08:00',
        lastActive: '2026-12-05T10:00:00Z',
        assignedOrders: [
          {
            orderId: '501',
            trackingNumber: 'SD-50101',
            dropoffCity: 'Colombo 03',
            priority: 'EXPRESS',
            status: 'IN_TRANSIT',
            merchantName: 'Ceylon Tea Exports',
          },
          {
            orderId: '502',
            trackingNumber: 'SD-50102',
            dropoffCity: 'Dehiwala',
            priority: 'HIGH',
            status: 'DELIVERED',
          },
        ],
      };

      const mapped = mapCourierProfileToFleetRecord(dto);

      expect(mapped.id).toBe('101');
      expect(mapped.courierCode).toBe('CR-101');
      expect(mapped.status).toBe('AVAILABLE');
      expect(mapped.vehicleType).toBe('Van');
      expect(mapped.zone).toBe('Colombo 07');
      expect(mapped.activeDeliveries).toBe(2);
      expect(mapped.maxCapacity).toBe(10);
      expect(mapped.rating).toBe(4.8);
      expect(mapped.assignedOrders).toEqual([
        {
          orderId: '501',
          trackingNumber: 'SD-50101',
          destination: 'Colombo 03',
          priority: 'URGENT',
          status: 'In Transit',
          assignedTime: 'Sender: Ceylon Tea Exports',
        },
        {
          orderId: '502',
          trackingNumber: 'SD-50102',
          destination: 'Dehiwala',
          priority: 'HIGH',
          status: 'Delivered',
          assignedTime: 'Active task',
        },
      ]);
    });

    it('falls back safely for unknown status, vehicle type, and missing optional fields', () => {
      const dto = {
        id: 0,
        courierCode: 'CR-999',
        name: 'Fallback Courier',
        status: 'UNKNOWN_STATE',
        vehicleType: 'Scooter',
      } as unknown as CourierProfileDto;

      const mapped = mapCourierProfileToFleetRecord(dto);

      expect(mapped.id).toBe('CR-999');
      expect(mapped.status).toBe('OFFLINE');
      expect(mapped.vehicleType).toBe('Motorcycle');
      expect(mapped.phone).toBe('—');
      expect(mapped.vehiclePlate).toBe('—');
      expect(mapped.zone).toBe('Unassigned Zone');
      expect(mapped.maxCapacity).toBe(8);
      expect(mapped.rating).toBeNull();
      expect(mapped.assignedOrders).toEqual([]);
    });
  });

  describe('calculateCourierSummaryMetrics', () => {
    it('computes totals across AVAILABLE, BUSY, ON_BREAK, and OFFLINE statuses', () => {
      const base = mapCourierProfileToFleetRecord({
        id: '1',
        courierCode: 'CR-1',
        name: 'A',
        phone: '+94770000000',
        status: 'AVAILABLE',
        vehicleType: 'Motorcycle',
        activeDeliveries: 0,
        maxCapacity: 8,
        completedToday: 0,
        totalCompletedLifetime: 0,
      });

      const metrics = calculateCourierSummaryMetrics([
        { ...base, id: '1', status: 'AVAILABLE' },
        { ...base, id: '2', status: 'AVAILABLE' },
        { ...base, id: '3', status: 'BUSY' },
        { ...base, id: '4', status: 'ON_BREAK' },
        { ...base, id: '5', status: 'OFFLINE' },
      ]);

      expect(metrics).toEqual({
        totalCouriers: 5,
        availableCouriers: 2,
        couriersOnDelivery: 1,
        unavailableCouriers: 2,
      });
    });

    it('returns all zeros for an empty fleet', () => {
      expect(calculateCourierSummaryMetrics([])).toEqual({
        totalCouriers: 0,
        availableCouriers: 0,
        couriersOnDelivery: 0,
        unavailableCouriers: 0,
      });
    });
  });
});
