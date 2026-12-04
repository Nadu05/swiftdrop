'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  PackageCheck,
  RefreshCw,
  Truck,
  Warehouse,
} from 'lucide-react';
import DeliverySummaryCards from '@/components/dispatcher/deliveries/DeliverySummaryCards';
import UnassignedDeliveryTable from '@/components/dispatcher/deliveries/UnassignedDeliveryTable';
import DeliveryDetailsModal from '@/components/dispatcher/deliveries/DeliveryDetailsModal';
import AssignCourierDialog from '@/components/dispatcher/deliveries/AssignCourierDialog';
import AssignBatchCourierDialog from '@/components/dispatcher/deliveries/AssignBatchCourierDialog';
import BranchDropoffDialog from '@/components/dispatcher/deliveries/BranchDropoffDialog';
import OrderDispatchActionModal from '@/components/organization/branch-admin/OrderDispatchActionModal';
import {
  resolveEffectiveDispatcherBranchId,
  shouldIncludeOrderInLastMileDeliveryQueue,
  shouldIncludeOrderInOriginPickupQueue,
} from '@/components/organization/branch-admin/parcel-dispatch-workflow';
import { getCustomerOrders } from '@/api/services/orders.api';
import type { PickupBatchSummaryDto, PickupTaskDto } from '@/api/services/dispatch.api';
import { useAuthStore } from '@/store/auth.store';
import {
  mapDeliveryJobToUnassigned,
  mapPickupTaskToQueueItem,
} from '@/components/dispatcher/deliveries/deliveriesApi';
import { isSameLocalDay } from '@/components/dispatcher/dateUtils';
import type {
  CourierAvailability,
  DeliverySummaryMetrics,
  UnassignedDelivery,
} from '@/components/dispatcher/deliveries/types';
import {
  dispatchQueryKeys,
  useAssignments,
  useDispatchBranches,
  useDispatchCouriers,
  usePickupTasks,
  useUnassignedDeliveries,
} from '@/hooks/api/use-dispatch';

type QueueTab = 'deliveries' | 'pickups';

export default function UnassignedDeliveriesPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [activeTab, setActiveTab] = useState<QueueTab>('deliveries');
  const [hasAutoSelectedTab, setHasAutoSelectedTab] = useState(false);

  // Queries with controlled 15s polling
  const unassignedQuery = useUnassignedDeliveries(undefined, { refetchInterval: 15_000 });
  const pickupTasksQuery = usePickupTasks(undefined, { refetchInterval: 15_000 });
  const couriersQuery = useDispatchCouriers(undefined, { refetchInterval: 15_000 });
  const assignmentsQuery = useAssignments(undefined, { refetchInterval: 15_000 });
  const branchesQuery = useDispatchBranches();
  const branchOrdersQuery = useQuery({
    queryKey: ['dispatcher', 'branch-orders'],
    queryFn: () => getCustomerOrders(),
    refetchInterval: 15_000,
  });

  const effectiveBranchId = useMemo(
    () =>
      resolveEffectiveDispatcherBranchId({
        userBranchId: user?.branchId,
        couriers: couriersQuery.data,
        pickupTasks: pickupTasksQuery.data,
        deliveryJobs: unassignedQuery.data,
      }),
    [user?.branchId, couriersQuery.data, pickupTasksQuery.data, unassignedQuery.data]
  );

  // Selected items for modals
  const [selectedDetailsDelivery, setSelectedDetailsDelivery] =
    useState<UnassignedDelivery | null>(null);
  const [selectedAssignDelivery, setSelectedAssignDelivery] =
    useState<UnassignedDelivery | null>(null);
  const [selectedAssignBatch, setSelectedAssignBatch] =
    useState<PickupBatchSummaryDto | null>(null);
  const [expandedBatchCodes, setExpandedBatchCodes] = useState<Record<string, boolean>>({});
  const [selectedActionModalOrderId, setSelectedActionModalOrderId] =
    useState<string | number | null>(null);
  const [branchDropoffOpen, setBranchDropoffOpen] = useState(false);
  const [branchDropoffTracking, setBranchDropoffTracking] = useState('');
  const [branchDropoffBranchId, setBranchDropoffBranchId] = useState<number | undefined>();

  // Toast feedback after actions
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 5500);
  };

  const unassignedDeliveries = useMemo(() => {
    const base = (unassignedQuery.data || [])
      .filter(
        (job) =>
          !effectiveBranchId ||
          !job.branchId ||
          Number(job.branchId) === Number(effectiveBranchId)
      )
      .map(mapDeliveryJobToUnassigned);
    const seenTrackings = new Set(base.map((d) => d.trackingNumber));
    const seenOrderIds = new Set(base.map((d) => String(d.orderId)));

    for (const order of branchOrdersQuery.data || []) {
      if (
        shouldIncludeOrderInLastMileDeliveryQueue(order, effectiveBranchId) &&
        !seenTrackings.has(order.trackingNumber) &&
        !seenOrderIds.has(String(order.id))
      ) {
        base.push({
          orderId: String(order.id),
          trackingNumber: order.trackingNumber,
          taskType: 'DELIVERY',
          branchId: order.destinationBranchId || order.originBranchId,
          branchName: order.destinationBranchName || order.originBranchName,
          pickupAddress: order.pickupAddress,
          recipientName: order.dropoffContactName || 'Recipient',
          recipientPhone: order.dropoffContactPhone || '—',
          deliveryAddress: order.dropoffAddress || '—',
          city: order.dropoffCity || '—',
          merchantName: order.pickupContactName || 'Sender',
          merchantContact: order.pickupContactPhone,
          orderDate: order.createdAt || new Date().toISOString(),
          priority: 'NORMAL',
          parcelInfo: {
            weightKg: Number(order.weightKg ?? 0),
            packageType: order.parcelDescription || 'Standard Parcel',
            dimensions: order.parcelSize,
            handlingNotes: order.deliveryInstructions,
          },
        });
      }
    }
    return base;
  }, [unassignedQuery.data, branchOrdersQuery.data, effectiveBranchId]);

  const openPickupTasks = useMemo(() => {
    const base: PickupTaskDto[] = (pickupTasksQuery.data || []).filter(
      (task) =>
        task.status !== 'BRANCH_RECEIVED' &&
        task.status !== 'CANCELLED' &&
        (!effectiveBranchId ||
          !task.originBranchId ||
          Number(task.originBranchId) === Number(effectiveBranchId))
    );
    const seenTrackings = new Set(base.map((t) => t.trackingNumber));
    const seenOrderIds = new Set(base.map((t) => String(t.orderId)));

    for (const order of branchOrdersQuery.data || []) {
      const s = String(order.status || '').toUpperCase();
      if (
        shouldIncludeOrderInOriginPickupQueue(order, effectiveBranchId) &&
        !seenTrackings.has(order.trackingNumber) &&
        !seenOrderIds.has(String(order.id))
      ) {
        const isDropoff =
          String(order.pickupMethod || '').toUpperCase() === 'BRANCH_DROPOFF' ||
          String(order.pickupMethod || '').toUpperCase() === 'BRANCH_DROP_OFF';
        base.push({
          id: Number(order.id),
          taskCode: `ORD-${order.id}`,
          orderId: Number(order.id),
          trackingNumber: order.trackingNumber,
          batchId: order.batchId ? String(order.batchId) : undefined,
          batchCode: order.batchCode || undefined,
          pickupMethod: isDropoff ? 'BRANCH_DROP_OFF' : 'COURIER_PICKUP',
          status:
            s === 'CONFIRMED' || s === 'CREATED'
              ? 'PENDING_ASSIGNMENT'
              : s === 'PICKUP_ASSIGNED'
                ? 'ASSIGNED'
                : 'PICKED_UP',
          priority: 'NORMAL',
          originBranchId: order.originBranchId ?? effectiveBranchId ?? undefined,
          originBranchName: order.originBranchName,
          destinationBranchId: order.destinationBranchId,
          destinationBranchName: order.destinationBranchName,
          sameBranch: Boolean(order.sameBranch),
          senderName: order.pickupContactName,
          senderPhone: order.pickupContactPhone,
          pickupAddress: order.pickupAddress,
          pickupCity: order.pickupCity,
          recipientName: order.dropoffContactName,
          recipientPhone: order.dropoffContactPhone,
          dropoffAddress: order.dropoffAddress,
          dropoffCity: order.dropoffCity,
          parcelCategory: order.parcelDescription || 'Standard Parcel',
          parcelSize: order.parcelSize,
          weightKg: order.weightKg,
          assignedCourierName: order.courierName || undefined,
          createdAt: order.createdAt,
        });
      }
    }
    return base;
  }, [pickupTasksQuery.data, branchOrdersQuery.data, effectiveBranchId]);

  useEffect(() => {
    if (
      !hasAutoSelectedTab &&
      unassignedDeliveries.length === 0 &&
      openPickupTasks.length > 0
    ) {
      setActiveTab('pickups');
      setHasAutoSelectedTab(true);
    }
  }, [hasAutoSelectedTab, unassignedDeliveries.length, openPickupTasks.length]);

  const pendingPickupAssignCount = useMemo(
    () => openPickupTasks.filter((t) => t.status === 'PENDING_ASSIGNMENT').length,
    [openPickupTasks]
  );

  const { pickupBatchGroups, individualPickupTasks } = useMemo(() => {
    const grouped = new Map<string, PickupTaskDto[]>();
    const singles: PickupTaskDto[] = [];

    for (const task of openPickupTasks) {
      const code = task.batchCode?.trim();
      if (code) {
        const list = grouped.get(code) ?? [];
        list.push(task);
        grouped.set(code, list);
      } else {
        singles.push(task);
      }
    }

    const batches: PickupBatchSummaryDto[] = Array.from(grouped.entries()).map(([batchCode, tasks]) => {
      const first = tasks[0];
      let pendingCount = 0;
      let assignedCount = 0;
      let acceptedCount = 0;
      let pickedUpCount = 0;
      let totalWeightKg = 0;
      let totalDeliveryFee = 0;
      let totalCodAmount = 0;
      let assignedCourierCode: string | undefined;
      let assignedCourierName: string | undefined;

      for (const t of tasks) {
        if (t.status === 'PENDING_ASSIGNMENT') pendingCount++;
        else if (t.status === 'ASSIGNED') assignedCount++;
        else if (t.status === 'ACCEPTED') acceptedCount++;
        else if (t.status === 'PICKED_UP' || t.status === 'BRANCH_RECEIVED') pickedUpCount++;
        totalWeightKg += Number(t.weightKg ?? 0);
        totalDeliveryFee += Number(t.deliveryFee ?? 0);
        totalCodAmount += Number(t.codAmount ?? 0);
        if (!assignedCourierName && t.assignedCourierName) {
          assignedCourierCode = t.assignedCourierCode;
          assignedCourierName = t.assignedCourierName;
        }
      }

      const status =
        pickedUpCount === tasks.length
          ? 'PICKED_UP'
          : pendingCount === tasks.length
            ? 'PENDING_ASSIGNMENT'
            : acceptedCount > 0 && pendingCount === 0 && assignedCount === 0
              ? 'ACCEPTED'
              : assignedCount > 0 && pendingCount === 0
                ? 'ASSIGNED'
                : 'PARTIAL';

      return {
        batchId: first.batchId,
        batchCode,
        originBranchId: first.originBranchId,
        originBranchCode: first.originBranchCode,
        originBranchName: first.originBranchName,
        pickupMethod: first.pickupMethod,
        status,
        merchantName: first.merchantName,
        senderName: first.senderName,
        senderPhone: first.senderPhone,
        pickupAddress: first.pickupAddress,
        pickupCity: first.pickupCity,
        parcelCount: tasks.length,
        pendingCount,
        assignedCount,
        acceptedCount,
        pickedUpCount,
        totalWeightKg: Number(totalWeightKg.toFixed(2)),
        totalDeliveryFee: Number(totalDeliveryFee.toFixed(2)),
        totalCodAmount: Number(totalCodAmount.toFixed(2)),
        assignedCourierCode,
        assignedCourierName,
        createdAt: first.createdAt,
        tasks,
      };
    });

    return { pickupBatchGroups: batches, individualPickupTasks: singles };
  }, [openPickupTasks]);

  const metrics: DeliverySummaryMetrics = useMemo(() => {
    const couriers = couriersQuery.data || [];
    const assignments = assignmentsQuery.data || [];
    const now = new Date();
    return {
      totalUnassigned: unassignedDeliveries.length,
      pendingPickups: pendingPickupAssignCount,
      availableCouriers: couriers.filter(
        (c) => c.status !== 'OFFLINE' && c.status !== 'ON_BREAK' && c.activeDeliveries < c.maxCapacity
      ).length,
      highPriorityDeliveries: unassignedDeliveries.filter(
        (item) => item.priority === 'URGENT' || item.priority === 'HIGH'
      ).length,
      assignedToday: assignments.filter((a) => isSameLocalDay(a.assignedAt || a.assignedDate, now))
        .length,
    };
  }, [unassignedDeliveries, pendingPickupAssignCount, couriersQuery.data, assignmentsQuery.data]);

  const isLoading =
    unassignedQuery.isLoading || pickupTasksQuery.isLoading || couriersQuery.isLoading;
  const isRefreshing =
    unassignedQuery.isFetching || pickupTasksQuery.isFetching || couriersQuery.isFetching;
  const loadError = unassignedQuery.error || pickupTasksQuery.error || couriersQuery.error;

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: dispatchQueryKeys.all });
    queryClient.invalidateQueries({ queryKey: ['dispatcher', 'branch-orders'] });
  };

  const handleAssignmentSuccess = ({
    order,
    courier,
  }: {
    order: UnassignedDelivery;
    courier: CourierAvailability;
  }) => {
    const label = order.taskType === 'PICKUP' ? 'Pickup task' : 'Delivery';
    showToast(
      `${label} for ${order.trackingNumber || `Order #${order.orderId}`} assigned to ${courier.name} (${courier.courierCode}).`
    );
    queryClient.invalidateQueries({ queryKey: dispatchQueryKeys.all });
    queryClient.invalidateQueries({ queryKey: ['dispatcher', 'branch-orders'] });
  };

  const handleOpenDropoffDialog = (trackingNumber = '', branchId?: number) => {
    setBranchDropoffTracking(trackingNumber);
    setBranchDropoffBranchId(branchId);
    setBranchDropoffOpen(true);
  };

  return (
    <div className="dispatcher-overview">
      {/* Page Header */}
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <h1 className="dispatcher-overview__title">Unassigned Deliveries &amp; Pickups</h1>
        </div>

        <div className="dispatcher-overview__actions">
          <button
            type="button"
            className="dispatcher-btn-primary"
            onClick={() => handleOpenDropoffDialog()}
          >
            <PackageCheck size={14} aria-hidden="true" />
            <span>Confirm Branch Drop-Off</span>
          </button>

          <button
            type="button"
            className="dispatcher-overview__refresh-btn"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            aria-label="Refresh dispatch queues"
          >
            <RefreshCw
              size={14}
              className={`dispatcher-overview__refresh-icon ${
                isRefreshing ? 'dispatcher-overview__refresh-icon--spinning' : ''
              }`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Success Notification Banner */}
      {toastMessage && (
        <div className="dispatcher-toast-banner" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Error Banner */}
      {loadError && (
        <div className="dispatcher-error-banner" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <div className="dispatcher-error-banner__body">
            <strong>Unable to load dispatch queues</strong>
            <p>
              {loadError instanceof Error
                ? loadError.message
                : 'Failed to connect to Dispatch Service.'}
            </p>
          </div>
          <button
            type="button"
            className="dispatcher-action-btn-secondary"
            onClick={handleRefresh}
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Metric Cards */}
      <DeliverySummaryCards metrics={metrics} />

      {/* Queue Mode Tabs */}
      <div className="dp-tabs" role="tablist" aria-label="Dispatch Queue Sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'deliveries'}
          onClick={() => setActiveTab('deliveries')}
          className={`dp-tab${activeTab === 'deliveries' ? ' dp-tab--active' : ''}`}
        >
          <Truck size={14} aria-hidden="true" />
          <span>Unassigned Deliveries</span>
          <span className="dp-tab__count">{unassignedDeliveries.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pickups'}
          onClick={() => setActiveTab('pickups')}
          className={`dp-tab${activeTab === 'pickups' ? ' dp-tab--active' : ''}`}
        >
          <Warehouse size={14} aria-hidden="true" />
          <span>Pickups &amp; Drop-Offs</span>
          <span className="dp-tab__count">{openPickupTasks.length}</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'deliveries' ? (
        <UnassignedDeliveryTable
          deliveries={unassignedDeliveries}
          isLoading={isLoading}
          onViewDetails={(d) => setSelectedDetailsDelivery(d)}
          onAssignCourier={(d) => setSelectedAssignDelivery(d)}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {/* Merchant Bulk Pickup Batches (Single-Courier Assignment) */}
          {pickupBatchGroups.length > 0 && (
            <section className="dispatcher-table-card" aria-label="Merchant bulk pickup batches" style={{ padding: '1.1rem 1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Layers size={17} style={{ color: '#2563eb' }} />
                  <h2 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0f172a' }}>
                    Merchant Bulk Pickup Batches ({pickupBatchGroups.length})
                  </h2>
                </div>
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Assign 1 courier to collect all parcels in a merchant batch in a single stop
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {pickupBatchGroups.map((batch) => {
                  const isDropoff =
                    batch.pickupMethod === 'BRANCH_DROP_OFF' ||
                    String(batch.pickupMethod) === 'BRANCH_DROPOFF';
                  const canAssignBatch = !isDropoff && batch.pendingCount > 0;
                  const isExpanded = Boolean(expandedBatchCodes[batch.batchCode]);

                  return (
                    <div
                      key={batch.batchCode}
                      style={{
                        border: '1.5px solid #bfdbfe',
                        borderRadius: '12px',
                        background: '#f8fafc',
                        padding: '0.95rem 1.05rem',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.85rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <strong style={{ fontFamily: 'monospace', fontSize: '0.9rem', color: '#1d4ed8' }}>
                              {batch.batchCode}
                            </strong>
                            <span className="dispatcher-status-badge dispatcher-status-badge--info">
                              {batch.parcelCount} Parcel{batch.parcelCount === 1 ? '' : 's'}
                            </span>
                            <span className="dispatcher-status-badge dispatcher-status-badge--neutral">
                              {Number(batch.totalWeightKg).toFixed(2)} kg total
                            </span>
                            <span
                              className={`dispatcher-status-badge ${
                                batch.status === 'PENDING_ASSIGNMENT'
                                  ? 'dispatcher-status-badge--warning'
                                  : 'dispatcher-status-badge--success'
                              }`}
                            >
                              {batch.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                            {batch.merchantName || batch.senderName || 'Merchant Partner'} ·{' '}
                            <span style={{ fontWeight: 500, color: '#475569' }}>
                              {batch.pickupAddress}
                              {batch.pickupCity ? `, ${batch.pickupCity}` : ''}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                            Origin: {batch.originBranchName || 'Origin Branch'}
                            {batch.senderPhone ? ` · ${batch.senderPhone}` : ''}
                            {batch.assignedCourierName ? (
                              <span style={{ color: '#16a34a', fontWeight: 700 }}>
                                {' '}· Assigned Courier: {batch.assignedCourierName}
                                {batch.assignedCourierCode ? ` (${batch.assignedCourierCode})` : ''}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="dispatcher-action-btn-secondary"
                            onClick={() =>
                              setExpandedBatchCodes((prev) => ({
                                ...prev,
                                [batch.batchCode]: !prev[batch.batchCode],
                              }))
                            }
                          >
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            <span>{isExpanded ? 'Hide Parcels' : `View ${batch.parcelCount} Parcels`}</span>
                          </button>

                          {canAssignBatch && (
                            <button
                              type="button"
                              className="dispatcher-btn-primary"
                              onClick={() => setSelectedAssignBatch(batch)}
                            >
                              <Layers size={14} />
                              <span>Assign 1 Courier ({batch.pendingCount} Parcels)</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div style={{ marginTop: '0.8rem', borderTop: '1px solid #e2e8f0', paddingTop: '0.7rem', overflowX: 'auto' }}>
                          <table className="dispatcher-table" style={{ fontSize: '0.8rem' }}>
                            <thead>
                              <tr>
                                <th>Tracking</th>
                                <th>Recipient &amp; Destination</th>
                                <th>Parcel</th>
                                <th>Status</th>
                                <th style={{ textAlign: 'right' }}>Manage</th>
                              </tr>
                            </thead>
                            <tbody>
                              {batch.tasks.map((t) => (
                                <tr key={t.id}>
                                  <td>
                                    <span className="dispatcher-tracking-number" style={{ color: '#2563eb' }}>
                                      {t.trackingNumber}
                                    </span>
                                  </td>
                                  <td>
                                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{t.recipientName || 'Recipient'}</div>
                                    <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                                      {t.dropoffCity || t.dropoffAddress} ({t.destinationBranchName || 'Dest'})
                                    </div>
                                  </td>
                                  <td>
                                    {t.parcelCategory || 'Parcel'} · {t.weightKg ?? 0} kg
                                  </td>
                                  <td>
                                    <span className="dispatcher-status-badge dispatcher-status-badge--neutral">
                                      {t.status.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <button
                                      type="button"
                                      className="dispatcher-action-btn-secondary"
                                      onClick={() => setSelectedActionModalOrderId(t.orderId ?? t.trackingNumber)}
                                    >
                                      Details
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Individual Pickup Tasks & Branch Drop-Offs */}
          <section className="dispatcher-table-card" aria-label="Pickup tasks and branch drop-offs">
          <div className="dispatcher-table-wrapper">
            <table className="dispatcher-table">
              <thead>
                <tr>
                  <th>Task / Tracking</th>
                  <th>Method &amp; Origin Branch</th>
                  <th>Sender &amp; Pickup Address</th>
                  <th>Parcel &amp; Status</th>
                  <th style={{ textAlign: 'right' }}>Dispatch Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                      Loading pickup tasks...
                    </td>
                  </tr>
                ) : individualPickupTasks.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>
                      {pickupBatchGroups.length > 0
                        ? 'No individual pickup tasks — all open pickups are grouped in Merchant Bulk Batches above.'
                        : 'No pending courier pickup tasks or awaiting branch drop-offs.'}
                    </td>
                  </tr>
                ) : (
                  individualPickupTasks.map((task) => {
                    const isDropoff =
                      task.pickupMethod === 'BRANCH_DROP_OFF' ||
                      String(task.pickupMethod) === 'BRANCH_DROPOFF';
                    const canAssign = !isDropoff && task.status === 'PENDING_ASSIGNMENT';
                    const canConfirmDropoff = isDropoff && task.status === 'PENDING_ASSIGNMENT';

                    return (
                      <tr key={task.id}>
                        <td>
                          <div style={{ fontWeight: 700, fontSize: '0.875rem', color: '#0f172a' }}>{task.taskCode}</div>
                          <div className="dispatcher-tracking-number" style={{ color: '#2563eb' }}>
                            {task.trackingNumber}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                            Order #{task.orderId}
                          </div>
                        </td>
                        <td>
                          <span
                            className={`dispatcher-status-badge ${
                              isDropoff
                                ? 'dispatcher-status-badge--info'
                                : 'dispatcher-status-badge--warning'
                            }`}
                          >
                            {isDropoff ? 'Branch Drop-Off' : 'Courier Pickup'}
                          </span>
                          <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>
                            {task.originBranchName || 'Origin Branch'} ({task.originBranchCode || '—'})
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, fontSize: '0.875rem', color: '#0f172a' }}>
                            {task.senderName || task.merchantName || 'Customer'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                            {task.pickupAddress || 'Walk-in drop-off'}
                            {task.pickupCity ? `, ${task.pickupCity}` : ''}
                          </div>
                          {task.senderPhone && (
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {task.senderPhone}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="dispatcher-status-badge dispatcher-status-badge--neutral">
                            {task.status.replace(/_/g, ' ')}
                          </span>
                          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.25rem' }}>
                            {task.parcelCategory || 'Parcel'} · {task.weightKg ?? 0} kg
                          </div>
                          {task.assignedCourierName && (
                            <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>
                              Courier: {task.assignedCourierName}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div
                            style={{
                              display: 'inline-flex',
                              gap: '0.45rem',
                              alignItems: 'center',
                              justifyContent: 'flex-end',
                              flexWrap: 'wrap',
                            }}
                          >
                            {canAssign ? (
                              <button
                                type="button"
                                className="dispatcher-btn-primary"
                                onClick={() =>
                                  setSelectedAssignDelivery(mapPickupTaskToQueueItem(task))
                                }
                              >
                                Assign Pickup Courier
                              </button>
                            ) : canConfirmDropoff ? (
                              <button
                                type="button"
                                className="dispatcher-action-btn-secondary"
                                onClick={() =>
                                  handleOpenDropoffDialog(task.trackingNumber, task.originBranchId)
                                }
                              >
                                Confirm Intake
                              </button>
                            ) : null}

                            <button
                              type="button"
                              className="dispatcher-action-btn-secondary"
                              onClick={() =>
                                setSelectedActionModalOrderId(
                                  task.orderId ?? task.trackingNumber
                                )
                              }
                            >
                              Manage / Transfer
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
        </div>
      )}

      {/* Single-Courier Batch Assignment Dialog */}
      <AssignBatchCourierDialog
        isOpen={selectedAssignBatch !== null}
        batch={selectedAssignBatch}
        onClose={() => setSelectedAssignBatch(null)}
        onSuccess={(summary) => {
          showToast(
            `Batch ${summary.batchCode} (${summary.parcelCount} parcels) assigned to ${summary.assignedCourierName || 'courier'}.`
          );
          handleRefresh();
        }}
      />

      {/* Delivery Details Modal */}
      <DeliveryDetailsModal
        isOpen={selectedDetailsDelivery !== null}
        delivery={selectedDetailsDelivery}
        onClose={() => setSelectedDetailsDelivery(null)}
        onAssignClick={(delivery) => {
          setSelectedDetailsDelivery(null);
          setSelectedAssignDelivery(delivery);
        }}
      />

      {/* Courier Assignment Dialog (Supports Both Delivery Jobs & Pickup Tasks) */}
      <AssignCourierDialog
        isOpen={selectedAssignDelivery !== null}
        order={selectedAssignDelivery}
        onClose={() => setSelectedAssignDelivery(null)}
        onSuccess={handleAssignmentSuccess}
      />

      {/* Branch Drop-Off Confirmation Dialog */}
      <BranchDropoffDialog
        isOpen={branchDropoffOpen}
        initialTrackingNumber={branchDropoffTracking}
        initialBranchId={branchDropoffBranchId}
        onClose={() => setBranchDropoffOpen(false)}
        onConfirmed={(msg) => {
          showToast(msg);
          handleRefresh();
        }}
      />

      {/* Full Order Details, Courier Assignment & Inter-Branch Transfer Modal */}
      <OrderDispatchActionModal
        isOpen={selectedActionModalOrderId !== null}
        orderIdOrTracking={selectedActionModalOrderId}
        initialOrder={
          (branchOrdersQuery.data || []).find(
            (o) =>
              String(o.id) === String(selectedActionModalOrderId) ||
              o.trackingNumber === String(selectedActionModalOrderId)
          ) ?? null
        }
        effectiveBranchId={effectiveBranchId}
        allBranches={branchesQuery.data || []}
        onClose={() => setSelectedActionModalOrderId(null)}
        onUpdated={handleRefresh}
      />
    </div>
  );
}
