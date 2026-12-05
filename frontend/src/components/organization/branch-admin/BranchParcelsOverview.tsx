'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Clock,
  ExternalLink,
  Package,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import { getCustomerOrders } from '@/api/services/orders.api';
import {
  dispatchApi,
  type DeliveryJobDto,
  type PickupTaskDto,
  type ReadyForTransferParcelDto,
  type TransferManifestDto,
} from '@/api/services/dispatch.api';
import type { OrderResponse } from '@/types/order.types';
import { isOrderAuthorizedForBranch } from '@/lib/auth/branch-admin-permissions';
import { useBranchAdminContext } from './useBranchAdminContext';
import BranchScopeBanner from './BranchScopeBanner';
import OrderDispatchActionModal from './OrderDispatchActionModal';
import {
  classifyOrderForBranchIncomingFlow,
  resolveParcelModalCapabilities,
} from './parcel-dispatch-workflow';

export interface BranchParcelsOverviewProps {
  defaultFlow?: 'INCOMING' | 'OUTGOING';
}

type IncomingStage =
  | 'ALL'
  | 'ARRIVING_FROM_OTHER_BRANCHES'
  | 'AWAITING_BRANCH_RECEIPT'
  | 'RECEIVED_BY_BRANCH';

type OutgoingStage =
  | 'ALL'
  | 'READY_FOR_DISPATCH'
  | 'HANDED_OVER_TO_TRANSPORT'
  | 'TRANSFERRED_TO_ANOTHER_BRANCH';

interface ParcelFlowRecord {
  key: string;
  orderId: string | number;
  trackingNumber: string;
  originBranchLabel: string;
  destinationBranchLabel: string;
  backendStatus: string;
  stageLabel: string;
  stageCode: IncomingStage | OutgoingStage;
  manifestCode?: string;
  courierName?: string;
  weightKg?: number;
  updatedAt?: string;
  actionLabel?: string;
  orderObject?: OrderResponse;
}

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function BranchParcelsOverview({
  defaultFlow = 'INCOMING',
}: BranchParcelsOverviewProps) {
  const {
    permissions,
    effectiveBranchId,
    branch,
    allBranches,
    isLoadingBranch,
    selectBranchForInspection,
  } = useBranchAdminContext();

  const isGlobalAdmin = permissions.canManageAllBranches;
  const [branchFilter, setBranchFilter] = useState<'ALL' | number>('ALL');
  const activeBranchId: number | null = isGlobalAdmin
    ? branchFilter === 'ALL'
      ? null
      : branchFilter
    : effectiveBranchId;

  const branchMap = useMemo(() => {
    const m = new Map<number, (typeof allBranches)[number]>();
    for (const b of allBranches) {
      m.set(Number(b.id), b);
    }
    if (branch) {
      m.set(Number(branch.id), branch);
    }
    return m;
  }, [allBranches, branch]);

  const formatBranchLabel = useCallback(
    (id?: number | null, name?: string | null, code?: string | null) => {
      if (name) return name;
      if (id && branchMap.get(Number(id))) {
        const b = branchMap.get(Number(id))!;
        return `${b.name} (${b.code})`;
      }
      if (code) return code;
      return id ? `Hub #${id}` : 'Hub';
    },
    [branchMap]
  );

  const [activeFlow, setActiveFlow] = useState<'INCOMING' | 'OUTGOING'>(
    defaultFlow
  );
  const [incomingStage, setIncomingStage] = useState<IncomingStage>('ALL');
  const [outgoingStage, setOutgoingStage] = useState<OutgoingStage>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [manifests, setManifests] = useState<TransferManifestDto[]>([]);
  const [readyParcels, setReadyParcels] = useState<ReadyForTransferParcelDto[]>([]);
  const [pickupTasks, setPickupTasks] = useState<PickupTaskDto[]>([]);
  const [deliveryJobs, setDeliveryJobs] = useState<DeliveryJobDto[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModalRecord, setSelectedModalRecord] =
    useState<ParcelFlowRecord | null>(null);

  useEffect(() => {
    setActiveFlow(defaultFlow);
  }, [defaultFlow]);

  const loadParcelFlowData = useCallback(
    async (manual = false) => {
      if (!isGlobalAdmin && !activeBranchId) {
        setIsLoading(false);
        return;
      }

      if (manual) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const [
          ordersRes,
          manifestsRes,
          readyRes,
          pickupsRes,
          jobsRes,
        ] = await Promise.allSettled([
          getCustomerOrders(),
          dispatchApi.listTransferManifests(
            activeBranchId ? { branchId: activeBranchId } : undefined
          ),
          dispatchApi.listReadyForTransferParcels(
            activeBranchId ? { originBranchId: activeBranchId } : undefined
          ),
          dispatchApi.getPickupTasks(
            activeBranchId ? { branchId: activeBranchId } : undefined
          ),
          dispatchApi.getDeliveryJobs(
            activeBranchId ? { branchId: activeBranchId } : undefined
          ),
        ]);

        if (ordersRes.status === 'fulfilled') {
          setOrders(
            activeBranchId
              ? ordersRes.value.filter((o) =>
                  isOrderAuthorizedForBranch(o, activeBranchId)
                )
              : ordersRes.value
          );
        } else {
          setOrders([]);
        }

        if (manifestsRes.status === 'fulfilled') {
          setManifests(
            activeBranchId
              ? manifestsRes.value.filter(
                  (m) =>
                    Number(m.originBranchId) === Number(activeBranchId) ||
                    Number(m.destinationBranchId) === Number(activeBranchId)
                )
              : manifestsRes.value
          );
        } else {
          setManifests([]);
        }

        if (readyRes.status === 'fulfilled') {
          setReadyParcels(
            activeBranchId
              ? readyRes.value.filter(
                  (r) => Number(r.originBranchId) === Number(activeBranchId)
                )
              : readyRes.value
          );
        } else {
          setReadyParcels([]);
        }

        if (pickupsRes.status === 'fulfilled') {
          setPickupTasks(
            activeBranchId
              ? pickupsRes.value.filter(
                  (p) =>
                    !p.originBranchId ||
                    Number(p.originBranchId) === Number(activeBranchId)
                )
              : pickupsRes.value
          );
        } else {
          setPickupTasks([]);
        }

        if (jobsRes.status === 'fulfilled') {
          setDeliveryJobs(
            activeBranchId
              ? jobsRes.value.filter(
                  (j) => !j.branchId || Number(j.branchId) === Number(activeBranchId)
                )
              : jobsRes.value
          );
        } else {
          setDeliveryJobs([]);
        }

        if (
          ordersRes.status === 'rejected' &&
          manifestsRes.status === 'rejected' &&
          readyRes.status === 'rejected'
        ) {
          setError(
            ordersRes.reason instanceof Error
              ? ordersRes.reason.message
              : 'Unable to load parcel flow data from backend services.'
          );
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isGlobalAdmin, activeBranchId]
  );

  useEffect(() => {
    loadParcelFlowData(false);
  }, [loadParcelFlowData]);

  // ── Build Incoming Parcel Records (strictly existing backend statuses) ────
  const incomingRecords = useMemo<ParcelFlowRecord[]>(() => {
    if (!isGlobalAdmin && !activeBranchId) return [];
    const map = new Map<string, ParcelFlowRecord>();

    // 1. From Inbound Transfer Manifests
    for (const m of manifests) {
      if (activeBranchId && Number(m.destinationBranchId) !== Number(activeBranchId)) continue;
      for (const item of m.parcels || []) {
        const isReceived =
          item.status === 'RECEIVED' ||
          ['RECEIVED', 'RECEIVED_WITH_DISCREPANCY', 'COMPLETED'].includes(m.status);
        const stageCode: IncomingStage = isReceived
          ? 'RECEIVED_BY_BRANCH'
          : m.status === 'IN_TRANSIT'
            ? 'AWAITING_BRANCH_RECEIPT'
            : 'ARRIVING_FROM_OTHER_BRANCHES';

        const stageLabel =
          stageCode === 'RECEIVED_BY_BRANCH'
            ? 'Received by Branch'
            : stageCode === 'AWAITING_BRANCH_RECEIPT'
              ? 'Awaiting Branch Receipt'
              : 'Arriving from Other Branch';

        map.set(item.trackingNumber, {
          key: `in-manifest-${m.manifestCode}-${item.trackingNumber}`,
          orderId: item.orderId,
          trackingNumber: item.trackingNumber,
          originBranchLabel: formatBranchLabel(
            m.originBranchId,
            m.originBranchName,
            m.originBranchCode
          ),
          destinationBranchLabel: formatBranchLabel(
            m.destinationBranchId,
            m.destinationBranchName,
            m.destinationBranchCode
          ),
          backendStatus: `${item.status} (Manifest ${m.status})`,
          stageLabel,
          stageCode,
          manifestCode: m.manifestCode,
          courierName: m.assignedCourierName,
          weightKg: item.weightKg,
          updatedAt:
            item.receivedAt ||
            m.destinationReceivedAt ||
            item.dispatchedAt ||
            m.departureAt ||
            m.createdAt,
        });
      }
    }

    // 2. From Orders (both Origin Branch first-mile/hub intake AND Destination Branch incoming)
    for (const o of orders) {
      if (map.has(o.trackingNumber)) continue;
      const targetBranchId =
        activeBranchId ?? Number(o.destinationBranchId ?? o.originBranchId ?? 0);
      if (!targetBranchId) continue;
      const classification = classifyOrderForBranchIncomingFlow(
        o,
        targetBranchId
      );
      if (!classification) continue;

      const capabilities = resolveParcelModalCapabilities(o, targetBranchId);
      const matchedPickup = pickupTasks.find(
        (p) =>
          p.trackingNumber === o.trackingNumber ||
          String(p.orderId) === String(o.id)
      );
      const matchedJob = deliveryJobs.find(
        (j) =>
          j.trackingNumber === o.trackingNumber ||
          String(j.orderId) === String(o.id)
      );

      map.set(o.trackingNumber, {
        key: `in-order-${o.id}`,
        orderId: o.id,
        trackingNumber: o.trackingNumber,
        originBranchLabel: formatBranchLabel(o.originBranchId, o.originBranchName),
        destinationBranchLabel: formatBranchLabel(
          o.destinationBranchId,
          o.destinationBranchName
        ),
        backendStatus: o.status,
        stageLabel: classification.stageLabel,
        stageCode: classification.stageCode,
        courierName:
          matchedJob?.courierName ||
          matchedPickup?.assignedCourierName ||
          o.courierName ||
          undefined,
        weightKg: o.weightKg,
        updatedAt: o.updatedAt || o.createdAt,
        actionLabel: capabilities.primaryNextActionLabel,
        orderObject: o,
      });
    }

    // 2b. From Origin Pickup Tasks not already represented in orders
    for (const p of pickupTasks) {
      if (!p.trackingNumber || map.has(p.trackingNumber)) continue;
      if (
        activeBranchId &&
        p.originBranchId &&
        Number(p.originBranchId) !== Number(activeBranchId)
      ) {
        continue;
      }
      const isReceived =
        p.status === 'BRANCH_RECEIVED' || p.status === 'PICKED_UP';
      map.set(p.trackingNumber, {
        key: `in-pickup-${p.id}`,
        orderId: p.orderId,
        trackingNumber: p.trackingNumber,
        originBranchLabel: formatBranchLabel(
          p.originBranchId || activeBranchId,
          p.originBranchName,
          p.originBranchCode
        ),
        destinationBranchLabel: formatBranchLabel(
          p.destinationBranchId || activeBranchId,
          p.destinationBranchName,
          p.destinationBranchCode
        ),
        backendStatus: p.status,
        stageLabel: isReceived
          ? 'Received at Origin Branch'
          : 'Awaiting Pickup to Branch',
        stageCode: isReceived
          ? 'RECEIVED_BY_BRANCH'
          : 'AWAITING_BRANCH_RECEIPT',
        courierName: p.assignedCourierName,
        weightKg: p.weightKg,
        updatedAt: p.pickedUpAt || p.branchConfirmedAt || p.createdAt,
        actionLabel:
          p.status === 'PENDING_ASSIGNMENT'
            ? 'Assign Pickup Courier'
            : 'Manage Order',
      });
    }

    // 3. From Destination Delivery Jobs
    for (const job of deliveryJobs) {
      if (!job.trackingNumber || map.has(job.trackingNumber)) continue;
      map.set(job.trackingNumber, {
        key: `in-job-${job.id}`,
        orderId: job.orderId,
        trackingNumber: job.trackingNumber,
        originBranchLabel: job.pickupCity || formatBranchLabel(job.branchId || activeBranchId),
        destinationBranchLabel: formatBranchLabel(
          job.branchId || activeBranchId,
          job.branchName,
          job.branchCode
        ),
        backendStatus: job.status,
        stageLabel: 'Received by Branch',
        stageCode: 'RECEIVED_BY_BRANCH',
        courierName: job.courierName,
        weightKg: job.parcel?.weightKg,
        updatedAt: job.updatedAt || job.createdAt,
        actionLabel:
          job.status === 'UNASSIGNED'
            ? 'Assign Delivery Courier'
            : 'Manage Order',
      });
    }

    return Array.from(map.values());
  }, [isGlobalAdmin, activeBranchId, manifests, orders, pickupTasks, deliveryJobs, formatBranchLabel]);

  // ── Build Outgoing Parcel Records (strictly existing backend statuses) ────
  const outgoingRecords = useMemo<ParcelFlowRecord[]>(() => {
    if (!isGlobalAdmin && !activeBranchId) return [];
    const map = new Map<string, ParcelFlowRecord>();

    // 1. Parcels Ready for Inter-Branch Transfer
    for (const r of readyParcels) {
      if (activeBranchId && Number(r.originBranchId) !== Number(activeBranchId)) continue;
      map.set(r.trackingNumber, {
        key: `out-ready-${r.trackingNumber}`,
        orderId: r.orderId,
        trackingNumber: r.trackingNumber,
        originBranchLabel: formatBranchLabel(
          r.originBranchId,
          r.originBranchName,
          r.originBranchCode
        ),
        destinationBranchLabel: formatBranchLabel(
          r.destinationBranchId,
          r.destinationBranchName,
          r.destinationBranchCode
        ),
        backendStatus: 'AT_ORIGIN_BRANCH (READY_FOR_TRANSFER)',
        stageLabel: 'Ready for Dispatch',
        stageCode: 'READY_FOR_DISPATCH',
        weightKg: r.weightKg,
        updatedAt: r.readySince,
      });
    }

    // 2. Outbound Transfer Manifests
    for (const m of manifests) {
      if (activeBranchId && Number(m.originBranchId) !== Number(activeBranchId)) continue;
      for (const item of m.parcels || []) {
        const isTransferred =
          item.status === 'RECEIVED' ||
          ['RECEIVED', 'RECEIVED_WITH_DISCREPANCY', 'COMPLETED'].includes(m.status);
        const isHandedOver =
          item.status === 'DISPATCHED' ||
          ['ASSIGNED', 'IN_TRANSIT'].includes(m.status);

        const stageCode: OutgoingStage = isTransferred
          ? 'TRANSFERRED_TO_ANOTHER_BRANCH'
          : isHandedOver
            ? 'HANDED_OVER_TO_TRANSPORT'
            : 'READY_FOR_DISPATCH';

        const stageLabel =
          stageCode === 'TRANSFERRED_TO_ANOTHER_BRANCH'
            ? 'Transferred to Another Branch'
            : stageCode === 'HANDED_OVER_TO_TRANSPORT'
              ? 'Handed Over to Transportation'
              : 'Ready for Dispatch';

        map.set(item.trackingNumber, {
          key: `out-manifest-${m.manifestCode}-${item.trackingNumber}`,
          orderId: item.orderId,
          trackingNumber: item.trackingNumber,
          originBranchLabel: formatBranchLabel(
            m.originBranchId,
            m.originBranchName,
            m.originBranchCode
          ),
          destinationBranchLabel: formatBranchLabel(
            m.destinationBranchId,
            m.destinationBranchName,
            m.destinationBranchCode
          ),
          backendStatus: `${item.status} (Manifest ${m.status})`,
          stageLabel,
          stageCode,
          manifestCode: m.manifestCode,
          courierName: m.assignedCourierName,
          weightKg: item.weightKg,
          updatedAt:
            item.dispatchedAt ||
            m.departureAt ||
            m.originHandoverAt ||
            m.createdAt,
        });
      }
    }

    // 3. Origin Pickup Tasks
    for (const p of pickupTasks) {
      if (!p.trackingNumber || map.has(p.trackingNumber)) continue;
      const s = (p.status || '').toUpperCase();
      const stageCode: OutgoingStage =
        s === 'PICKED_UP' ? 'HANDED_OVER_TO_TRANSPORT' : 'READY_FOR_DISPATCH';
      const stageLabel =
        stageCode === 'HANDED_OVER_TO_TRANSPORT'
          ? 'Handed Over to Transportation'
          : 'Ready for Dispatch';

      map.set(p.trackingNumber, {
        key: `out-pickup-${p.id}`,
        orderId: p.orderId,
        trackingNumber: p.trackingNumber,
        originBranchLabel: formatBranchLabel(
          p.originBranchId || activeBranchId,
          p.originBranchName,
          p.originBranchCode
        ),
        destinationBranchLabel: formatBranchLabel(
          p.destinationBranchId || activeBranchId,
          p.destinationBranchName,
          p.destinationBranchCode
        ),
        backendStatus: p.status,
        stageLabel,
        stageCode,
        courierName: p.assignedCourierName,
        weightKg: p.weightKg,
        updatedAt: p.pickedUpAt || p.branchConfirmedAt || p.createdAt,
      });
    }

    // 4. Orders
    for (const o of orders) {
      if (activeBranchId && Number(o.originBranchId) !== Number(activeBranchId)) continue;
      if (map.has(o.trackingNumber)) continue;

      const s = (o.status || '').toUpperCase();
      let stageCode: OutgoingStage = 'READY_FOR_DISPATCH';
      if (
        !o.sameBranch &&
        ['AT_DESTINATION_BRANCH', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(s)
      ) {
        stageCode = 'TRANSFERRED_TO_ANOTHER_BRANCH';
      } else if (['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(s)) {
        stageCode = 'HANDED_OVER_TO_TRANSPORT';
      } else {
        stageCode = 'READY_FOR_DISPATCH';
      }

      const stageLabel =
        stageCode === 'TRANSFERRED_TO_ANOTHER_BRANCH'
          ? 'Transferred to Another Branch'
          : stageCode === 'HANDED_OVER_TO_TRANSPORT'
            ? 'Handed Over to Transportation'
            : 'Ready for Dispatch';

      map.set(o.trackingNumber, {
        key: `out-order-${o.id}`,
        orderId: o.id,
        trackingNumber: o.trackingNumber,
        originBranchLabel: formatBranchLabel(o.originBranchId, o.originBranchName),
        destinationBranchLabel: formatBranchLabel(
          o.destinationBranchId,
          o.destinationBranchName
        ),
        backendStatus: o.status,
        stageLabel,
        stageCode,
        weightKg: o.weightKg,
        updatedAt: o.updatedAt || o.createdAt,
      });
    }

    return Array.from(map.values());
  }, [isGlobalAdmin, activeBranchId, readyParcels, manifests, pickupTasks, orders, formatBranchLabel]);

  const incomingCounts = useMemo(() => {
    return {
      total: incomingRecords.length,
      arriving: incomingRecords.filter(
        (r) => r.stageCode === 'ARRIVING_FROM_OTHER_BRANCHES'
      ).length,
      awaitingReceipt: incomingRecords.filter(
        (r) => r.stageCode === 'AWAITING_BRANCH_RECEIPT'
      ).length,
      received: incomingRecords.filter(
        (r) => r.stageCode === 'RECEIVED_BY_BRANCH'
      ).length,
    };
  }, [incomingRecords]);

  const outgoingCounts = useMemo(() => {
    return {
      total: outgoingRecords.length,
      readyForDispatch: outgoingRecords.filter(
        (r) => r.stageCode === 'READY_FOR_DISPATCH'
      ).length,
      handedOver: outgoingRecords.filter(
        (r) => r.stageCode === 'HANDED_OVER_TO_TRANSPORT'
      ).length,
      transferred: outgoingRecords.filter(
        (r) => r.stageCode === 'TRANSFERRED_TO_ANOTHER_BRANCH'
      ).length,
    };
  }, [outgoingRecords]);

  const displayedRecords = useMemo(() => {
    const base = activeFlow === 'INCOMING' ? incomingRecords : outgoingRecords;
    const stageFilter = activeFlow === 'INCOMING' ? incomingStage : outgoingStage;
    const q = searchQuery.trim().toLowerCase();

    return base.filter((r) => {
      if (stageFilter !== 'ALL' && r.stageCode !== stageFilter) {
        return false;
      }
      if (q.length > 0) {
        return (
          r.trackingNumber.toLowerCase().includes(q) ||
          String(r.orderId).toLowerCase().includes(q) ||
          (r.manifestCode || '').toLowerCase().includes(q) ||
          r.originBranchLabel.toLowerCase().includes(q) ||
          r.destinationBranchLabel.toLowerCase().includes(q) ||
          (r.courierName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    activeFlow,
    incomingRecords,
    outgoingRecords,
    incomingStage,
    outgoingStage,
    searchQuery,
  ]);

  return (
    <div className="org-page">
      {!isGlobalAdmin && (
        <BranchScopeBanner
          branch={branch}
          effectiveBranchId={effectiveBranchId}
          permissions={permissions}
          allBranches={allBranches}
          onSelectBranch={selectBranchForInspection}
          isLoading={isLoadingBranch}
        />
      )}

      {/* Page Heading */}
      <header className="org-page-header">
        <div className="org-page-header__titles">
          <p className="org-page-header__eyebrow">
            {isGlobalAdmin
              ? 'Head Office / Network Parcel Flow'
              : 'Branch Administration / Hub Parcel Flow'}
          </p>
          <h1 className="org-page-header__title">
            {activeFlow === 'INCOMING'
              ? 'Incoming Parcels Overview'
              : 'Outgoing Parcels Overview'}
          </h1>
        </div>
      </header>

      {/* Stage Summary Cards */}
      {activeFlow === 'INCOMING' ? (
        <section
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          aria-label="Incoming parcel stages"
        >
          <button
            type="button"
            onClick={() =>
              setIncomingStage(
                incomingStage === 'ARRIVING_FROM_OTHER_BRANCHES'
                  ? 'ALL'
                  : 'ARRIVING_FROM_OTHER_BRANCHES'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                incomingStage === 'ARRIVING_FROM_OTHER_BRANCHES'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                incomingStage === 'ARRIVING_FROM_OTHER_BRANCHES'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  1. Arriving from Other Branches
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : incomingCounts.arriving}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--blue" aria-hidden="true">
                <Truck size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                Inter-branch linehaul manifests &amp; orders en route
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setIncomingStage(
                incomingStage === 'AWAITING_BRANCH_RECEIPT'
                  ? 'ALL'
                  : 'AWAITING_BRANCH_RECEIPT'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                incomingStage === 'AWAITING_BRANCH_RECEIPT'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                incomingStage === 'AWAITING_BRANCH_RECEIPT'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  2. Awaiting Branch Receipt
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : incomingCounts.awaitingReceipt}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--indigo" aria-hidden="true">
                <Clock size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                Inbound parcels pending destination hub scan
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setIncomingStage(
                incomingStage === 'RECEIVED_BY_BRANCH'
                  ? 'ALL'
                  : 'RECEIVED_BY_BRANCH'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                incomingStage === 'RECEIVED_BY_BRANCH'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                incomingStage === 'RECEIVED_BY_BRANCH'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  3. Received by the Branch
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : incomingCounts.received}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--green" aria-hidden="true">
                <CheckCircle2 size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                Confirmed at destination hub or out for delivery
              </span>
            </div>
          </button>
        </section>
      ) : (
        <section
          className="grid grid-cols-1 gap-4 md:grid-cols-3"
          aria-label="Outgoing parcel stages"
        >
          <button
            type="button"
            onClick={() =>
              setOutgoingStage(
                outgoingStage === 'READY_FOR_DISPATCH'
                  ? 'ALL'
                  : 'READY_FOR_DISPATCH'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                outgoingStage === 'READY_FOR_DISPATCH'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                outgoingStage === 'READY_FOR_DISPATCH'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  1. Parcels Ready for Dispatch
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : outgoingCounts.readyForDispatch}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--blue" aria-hidden="true">
                <Package size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                At origin branch awaiting manifest or courier pickup
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setOutgoingStage(
                outgoingStage === 'HANDED_OVER_TO_TRANSPORT'
                  ? 'ALL'
                  : 'HANDED_OVER_TO_TRANSPORT'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                outgoingStage === 'HANDED_OVER_TO_TRANSPORT'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                outgoingStage === 'HANDED_OVER_TO_TRANSPORT'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  2. Handed Over to Transportation
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : outgoingCounts.handedOver}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--slate" aria-hidden="true">
                <Truck size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                Dispatched on active transport manifests or courier routes
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setOutgoingStage(
                outgoingStage === 'TRANSFERRED_TO_ANOTHER_BRANCH'
                  ? 'ALL'
                  : 'TRANSFERRED_TO_ANOTHER_BRANCH'
              )
            }
            className="org-summary-card text-left transition"
            style={{
              width: '100%',
              cursor: 'pointer',
              borderColor:
                outgoingStage === 'TRANSFERRED_TO_ANOTHER_BRANCH'
                  ? '#2963F0'
                  : undefined,
              backgroundColor:
                outgoingStage === 'TRANSFERRED_TO_ANOTHER_BRANCH'
                  ? '#F4F8FF'
                  : undefined,
            }}
          >
            <div className="org-summary-card__top">
              <div className="org-summary-card__info">
                <span className="org-summary-card__title">
                  3. Transferred to Another Branch
                </span>
                <div className="org-summary-card__value">
                  {isLoading ? '—' : outgoingCounts.transferred}
                </div>
              </div>
              <div className="org-summary-card__icon org-summary-card__icon--green" aria-hidden="true">
                <CheckCircle2 size={20} strokeWidth={2.1} />
              </div>
            </div>
            <div className="org-summary-card__bottom">
              <span className="org-summary-card__desc">
                Received and verified by destination branch hub
              </span>
            </div>
          </button>
        </section>
      )}

      {/* Search & Stage Filter Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] bg-white p-4 shadow-sm">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by tracking number, order ID, manifest code, or courier..."
            className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] py-2 pl-9 pr-3 text-xs text-[#111827] placeholder-[#64748B] focus:border-[#1677E8] focus:bg-white focus:outline-none"
          />
        </div>

        {isGlobalAdmin && (
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) =>
              setBranchFilter(
                e.target.value === 'ALL' ? 'ALL' : Number(e.target.value)
              )
            }
            className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1677E8] focus:outline-none"
          >
            <option value="ALL">All Branches</option>
            {allBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => {
            setIncomingStage('ALL');
            setOutgoingStage('ALL');
            setSearchQuery('');
            setBranchFilter('ALL');
          }}
          className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#E5EAF0]"
        >
          Show All Stages
        </button>
      </div>

      {/* Parcels Table */}
      <section className="org-directory-card" aria-label="Branch parcel flow table">
        {isLoading ? (
          <div className="org-state-box" role="status">
            <span className="org-spinner" aria-hidden="true" />
            <p className="org-state-box__title">Loading branch parcel flow...</p>
          </div>
        ) : error ? (
          <div className="org-state-box org-state-box--error" role="alert">
            <div className="org-state-box__icon org-state-box__icon--error">
              <AlertCircle size={22} />
            </div>
            <h3 className="org-state-box__title">Unable to load parcel flow</h3>
            <p className="org-state-box__desc">{error}</p>
          </div>
        ) : displayedRecords.length === 0 ? (
          <div className="org-state-box">
            <div className="org-state-box__icon">
              <Package size={22} />
            </div>
            <h3 className="org-state-box__title">
              No {activeFlow.toLowerCase()} parcels in this stage
            </h3>
            <p className="org-state-box__desc">
              No parcels matched the selected {activeFlow.toLowerCase()} operational
              stage.
            </p>
          </div>
        ) : (
          <div className="org-table-wrapper">
            <table className="org-table" aria-label="Parcel flow records">
              <thead>
                <tr>
                  <th scope="col">Tracking / Order ID</th>
                  <th scope="col">Operational Stage</th>
                  <th scope="col">Origin → Destination</th>
                  <th scope="col">Backend Status</th>
                  <th scope="col">Manifest / Courier</th>
                  <th scope="col">Last Updated</th>
                  <th scope="col" className="org-table__th--actions">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedRecords.map((rec) => (
                  <tr
                    key={rec.key}
                    onClick={() => setSelectedModalRecord(rec)}
                    className="org-table__row cursor-pointer transition hover:bg-[#F5F7FA]"
                  >
                    <td data-label="Tracking / Order ID">
                      <span className="org-branch-code">{rec.trackingNumber}</span>
                      <div className="mt-0.5 text-[11px] text-[#64748B]">
                        Order #{rec.orderId}
                        {rec.weightKg ? ` · ${rec.weightKg} kg` : ''}
                      </div>
                    </td>

                    <td data-label="Operational Stage">
                      <span className="inline-flex rounded-full border border-[#BFDBFE] bg-[#EAF3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#102B50]">
                        {rec.stageLabel}
                      </span>
                    </td>

                    <td data-label="Origin → Destination">
                      <span className="text-xs font-medium text-[#111827]">
                        {rec.originBranchLabel} → {rec.destinationBranchLabel}
                      </span>
                    </td>

                    <td data-label="Backend Status">
                      <code className="rounded bg-[#F5F7FA] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {rec.backendStatus}
                      </code>
                    </td>

                    <td data-label="Manifest / Courier">
                      <div className="text-xs text-[#111827]">
                        {rec.manifestCode ? (
                          <span className="font-mono font-semibold text-[#1677E8]">
                            {rec.manifestCode}
                          </span>
                        ) : (
                          'Direct / Local'
                        )}
                      </div>
                      {rec.courierName && (
                        <div className="text-[11px] text-[#64748B]">
                          Courier: {rec.courierName}
                        </div>
                      )}
                    </td>

                    <td data-label="Last Updated">
                      <span className="text-xs text-[#64748B]">
                        {formatDateTime(rec.updatedAt)}
                      </span>
                    </td>

                    <td
                      data-label="Action"
                      className="org-table__td--actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedModalRecord(rec)}
                        className="org-action-btn"
                      >
                        <span>{rec.actionLabel || 'Manage Order'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <OrderDispatchActionModal
        isOpen={selectedModalRecord !== null}
        orderIdOrTracking={
          selectedModalRecord?.orderId ??
          selectedModalRecord?.trackingNumber ??
          null
        }
        initialOrder={selectedModalRecord?.orderObject ?? null}
        effectiveBranchId={effectiveBranchId}
        allBranches={allBranches}
        manifestCode={selectedModalRecord?.manifestCode}
        onClose={() => setSelectedModalRecord(null)}
        onUpdated={() => loadParcelFlowData(true)}
      />
    </div>
  );
}
