'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Calendar,
  ChartColumn,
  CheckCircle2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCustomerOrders } from '@/api/services/orders.api';
import {
  dispatchApi,
  type DeliveryExceptionDto,
  type DeliveryJobDto,
  type PickupTaskDto,
  type TransferManifestDto,
} from '@/api/services/dispatch.api';
import type { OrderResponse } from '@/types/order.types';
import { isOrderAuthorizedForBranch } from '@/lib/auth/branch-admin-permissions';
import { useBranchAdminContext } from './useBranchAdminContext';

const STATUS_COLORS = [
  '#2563eb', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#8b5cf6', // Purple
  '#ef4444', // Red
  '#06b6d4', // Cyan
  '#6366f1', // Indigo
];

type TimePeriodPreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'quarter'
  | 'custom';

function toInputDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateWindow(
  preset: TimePeriodPreset,
  customStart: string,
  customEnd: string
): { start: Date; end: Date } {
  const now = new Date();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );

  switch (preset) {
    case 'today':
      return { start: startOfToday, end: endOfToday };
    case 'yesterday': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 1);
      const end = new Date(endOfToday);
      end.setDate(end.getDate() - 1);
      return { start, end };
    }
    case '7d': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 6);
      return { start, end: endOfToday };
    }
    case '30d': {
      const start = new Date(startOfToday);
      start.setDate(start.getDate() - 29);
      return { start, end: endOfToday };
    }
    case 'quarter': {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = new Date(now.getFullYear(), quarterStartMonth, 1, 0, 0, 0, 0);
      return { start, end: endOfToday };
    }
    case 'custom': {
      const start = customStart
        ? new Date(`${customStart}T00:00:00`)
        : startOfToday;
      const end = customEnd
        ? new Date(`${customEnd}T23:59:59.999`)
        : endOfToday;
      return start <= end ? { start, end } : { start: end, end: start };
    }
  }
}

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function BranchAnalyticsView() {
  const { effectiveBranchId } = useBranchAdminContext();

  const [isMounted, setIsMounted] = useState(false);
  const [timePeriod, setTimePeriod] = useState<TimePeriodPreset>('today');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toInputDateString(d);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() =>
    toInputDateString(new Date())
  );

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [deliveryJobs, setDeliveryJobs] = useState<DeliveryJobDto[]>([]);
  const [pickupTasks, setPickupTasks] = useState<PickupTaskDto[]>([]);
  const [exceptions, setExceptions] = useState<DeliveryExceptionDto[]>([]);
  const [manifests, setManifests] = useState<TransferManifestDto[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const loadAnalyticsData = useCallback(async () => {
    if (!effectiveBranchId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [ordersRes, jobsRes, pickupsRes, excRes, manifestsRes] =
        await Promise.allSettled([
          getCustomerOrders(),
          dispatchApi.getDeliveryJobs({ branchId: effectiveBranchId }),
          dispatchApi.getPickupTasks({ branchId: effectiveBranchId }),
          dispatchApi.getExceptions({ branchId: effectiveBranchId }),
          dispatchApi.listTransferManifests({ branchId: effectiveBranchId }),
        ]);

      if (ordersRes.status === 'fulfilled') {
        setOrders(
          ordersRes.value.filter((o) =>
            isOrderAuthorizedForBranch(o, effectiveBranchId)
          )
        );
      } else {
        setOrders([]);
      }

      if (jobsRes.status === 'fulfilled') {
        setDeliveryJobs(
          jobsRes.value.filter(
            (j) => !j.branchId || Number(j.branchId) === Number(effectiveBranchId)
          )
        );
      } else {
        setDeliveryJobs([]);
      }

      if (pickupsRes.status === 'fulfilled') {
        setPickupTasks(
          pickupsRes.value.filter(
            (p) =>
              !p.originBranchId ||
              Number(p.originBranchId) === Number(effectiveBranchId)
          )
        );
      } else {
        setPickupTasks([]);
      }

      if (excRes.status === 'fulfilled') {
        setExceptions(
          excRes.value.filter(
            (e) => !e.branchId || Number(e.branchId) === Number(effectiveBranchId)
          )
        );
      } else {
        setExceptions([]);
      }

      if (manifestsRes.status === 'fulfilled') {
        setManifests(manifestsRes.value);
      } else {
        setManifests([]);
      }

      if (ordersRes.status === 'rejected' && jobsRes.status === 'rejected') {
        setError(
          ordersRes.reason instanceof Error
            ? ordersRes.reason.message
            : 'Unable to load branch operational records for analytics.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [effectiveBranchId]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  const currentQuarterLabel = useMemo(() => {
    const q = Math.floor(new Date().getMonth() / 3) + 1;
    return `This Quarter (Q${q})`;
  }, []);

  // ── Compute Real Analytics from Live Backend Data (Filtered by Time Period) ─
  const analytics = useMemo(() => {
    const { start, end } = getDateWindow(
      timePeriod,
      customStartDate,
      customEndDate
    );

    const isInRange = (timestamp?: string | null) => {
      if (!timestamp) return false;
      const parsed = new Date(timestamp);
      if (Number.isNaN(parsed.getTime())) return false;
      return parsed >= start && parsed <= end;
    };

    const scopedOrders = orders.filter((o) =>
      isInRange(o.createdAt || o.updatedAt)
    );
    const scopedJobs = deliveryJobs.filter((j) =>
      isInRange(j.createdAt || j.updatedAt)
    );
    const scopedPickups = pickupTasks.filter((p) =>
      isInRange(p.createdAt || p.completedAt)
    );
    const scopedExceptions = exceptions.filter((e) =>
      isInRange(e.createdAt)
    );
    const scopedManifests = manifests.filter((m) =>
      isInRange(m.createdAt || m.completedAt)
    );

    const totalOrders = scopedOrders.length;
    const deliveredOrders = scopedOrders.filter(
      (o) => (o.status || '').toUpperCase() === 'DELIVERED'
    ).length;
    const deliveredJobs = scopedJobs.filter(
      (j) => (j.status || '').toUpperCase() === 'DELIVERED'
    ).length;
    const deliveredCount = Math.max(deliveredOrders, deliveredJobs);

    const failedOrders = scopedOrders.filter((o) =>
      ['DELIVERY_FAILED', 'FAILED'].includes((o.status || '').toUpperCase())
    ).length;
    const failedJobs = scopedJobs.filter(
      (j) => (j.status || '').toUpperCase() === 'FAILED'
    ).length;
    const failedCount = Math.max(
      failedOrders,
      failedJobs,
      scopedExceptions.length
    );

    const terminalTotal = deliveredCount + failedCount;
    const deliverySuccessRate =
      terminalTotal > 0
        ? Math.round((deliveredCount / terminalTotal) * 1000) / 10
        : totalOrders > 0
          ? Math.round((deliveredCount / totalOrders) * 1000) / 10
          : null;

    // Incoming vs Outgoing
    const incomingCount =
      scopedOrders.filter(
        (o) => Number(o.destinationBranchId) === Number(effectiveBranchId)
      ).length || scopedJobs.length;
    const outgoingCount =
      scopedOrders.filter(
        (o) => Number(o.originBranchId) === Number(effectiveBranchId)
      ).length || scopedPickups.length;

    // Order Status Distribution
    const statusMap = new Map<string, number>();
    for (const o of scopedOrders) {
      const st = (o.status || 'UNKNOWN').toUpperCase();
      statusMap.set(st, (statusMap.get(st) || 0) + 1);
    }
    if (scopedOrders.length === 0) {
      for (const j of scopedJobs) {
        const st = (j.status || 'UNKNOWN').toUpperCase();
        statusMap.set(st, (statusMap.get(st) || 0) + 1);
      }
    }

    const statusDistribution = Array.from(statusMap.entries())
      .map(([status, count]) => ({
        status,
        label: formatStatusLabel(status),
        count,
        pct:
          totalOrders > 0
            ? Math.round((count / totalOrders) * 100)
            : scopedJobs.length > 0
              ? Math.round((count / scopedJobs.length) * 100)
              : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Daily Order Volume (grouped by YYYY-MM-DD from real createdAt timestamps)
    const dailyMap = new Map<string, number>();
    for (const o of scopedOrders) {
      if (!o.createdAt) continue;
      const day = o.createdAt.slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
    }
    const dailyVolumes = Array.from(dailyMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10);

    const inboundManifestCount = scopedManifests.filter(
      (m) => Number(m.destinationBranchId) === Number(effectiveBranchId)
    ).length;
    const outboundManifestCount = scopedManifests.filter(
      (m) => Number(m.originBranchId) === Number(effectiveBranchId)
    ).length;

    const parcelBalanceData = [
      {
        direction: 'Incoming Parcels',
        count: incomingCount,
        fill: '#2563eb',
      },
      {
        direction: 'Outgoing Parcels',
        count: outgoingCount,
        fill: '#10b981',
      },
    ];

    return {
      totalOrders,
      deliveredCount,
      failedCount,
      exceptionCount: scopedExceptions.length,
      deliverySuccessRate,
      incomingCount,
      outgoingCount,
      statusDistribution,
      dailyVolumes,
      parcelBalanceData,
      inboundManifestCount,
      outboundManifestCount,
    };
  }, [
    orders,
    deliveryJobs,
    pickupTasks,
    exceptions,
    manifests,
    effectiveBranchId,
    timePeriod,
    customStartDate,
    customEndDate,
  ]);

  return (
    <div className="org-page">
      {/* Page Heading */}
      <header className="org-page-header">
        <div className="org-page-header__titles">
          <p className="org-page-header__eyebrow">
            Branch Administration / Performance &amp; Telemetry
          </p>
          <h1 className="org-page-header__title">Branch Reports &amp; Analytics</h1>
        </div>
      </header>

      {/* Interactive Time Period Selector Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-[#E5EAF0] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar size={16} className="text-blue-600" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Analytics Time Period:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-md bg-slate-100 p-1">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'quarter', label: currentQuarterLabel },
                { id: 'custom', label: 'Custom Range' },
              ] as const
            ).map((preset) => {
              const isSelected = timePeriod === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setTimePeriod(preset.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {timePeriod === 'custom' && (
          <div className="mt-1 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="branch-custom-date-start"
                className="text-xs font-semibold text-slate-600"
              >
                From:
              </label>
              <input
                id="branch-custom-date-start"
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-8 w-36 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="branch-custom-date-end"
                className="text-xs font-semibold text-slate-600"
              >
                To:
              </label>
              <input
                id="branch-custom-date-end"
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="h-8 w-36 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Top Analytics KPI Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E5EAF0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Total Branch Volume
            </span>
            <ChartColumn className="h-4 w-4 text-[#1677E8]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#111827]">
            {isLoading ? '—' : analytics.totalOrders}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Total branch-scoped orders recorded
          </p>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Delivery Success Rate
            </span>
            <TrendingUp className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#059669]">
            {isLoading
              ? '—'
              : analytics.deliverySuccessRate !== null
                ? `${analytics.deliverySuccessRate}%`
                : 'N/A'}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {analytics.deliveredCount} delivered orders
          </p>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Failed Deliveries
            </span>
            <XCircle className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#DC2626]">
            {isLoading ? '—' : analytics.failedCount}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {analytics.exceptionCount} dispatch exception records
          </p>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Incoming vs Outgoing
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#102B50]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[#102B50]">
            {isLoading
              ? '—'
              : `${analytics.incomingCount} In / ${analytics.outgoingCount} Out`}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {analytics.inboundManifestCount} inbound ·{' '}
            {analytics.outboundManifestCount} outbound manifests
          </p>
        </div>
      </div>

      {error && (
        <div className="org-state-box org-state-box--error mb-6" role="alert">
          <div className="org-state-box__icon org-state-box__icon--error">
            <AlertCircle size={22} />
          </div>
          <h3 className="org-state-box__title">Unable to load branch analytics</h3>
          <p className="org-state-box__desc">{error}</p>
        </div>
      )}

      {/* Analytics Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Daily Order Volume */}
        <section className="rounded-xl border border-[#E5EAF0] bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#111827]">
            Daily Order Volume
          </h2>

          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              Computing daily order volume...
            </div>
          ) : analytics.dailyVolumes.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              No dated order records available for Branch #{effectiveBranchId}.
            </div>
          ) : (
            <div className="mt-4" style={{ width: '100%', height: 240 }}>
              {isMounted && (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={analytics.dailyVolumes}
                    margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E5EAF0"
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={{ stroke: '#E5EAF0' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5EAF0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Orders"
                      fill="#2563eb"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={56}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </section>

        {/* 2. Order Status Distribution */}
        <section className="rounded-xl border border-[#E5EAF0] bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#111827]">
            Order Status Distribution
          </h2>

          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              Computing status distribution...
            </div>
          ) : analytics.statusDistribution.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#64748B]">
              No branch orders available to compute status distribution.
            </div>
          ) : (
            <div className="mt-4" style={{ width: '100%', height: 240 }}>
              {isMounted && (
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={analytics.statusDistribution}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="45%"
                      innerRadius={54}
                      outerRadius={84}
                      paddingAngle={
                        analytics.statusDistribution.length > 1 ? 3 : 0
                      }
                    >
                      {analytics.statusDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [`${value} orders`, name]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5EAF0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: '12px', color: '#475569' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </section>

        {/* 3. Incoming vs Outgoing Parcels Comparison */}
        <section className="rounded-xl border border-[#E5EAF0] bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="text-base font-bold text-[#111827]">
            Incoming versus Outgoing Parcels Balance
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-center">
            <div style={{ width: '100%', height: 210 }}>
              {isMounted && !isLoading && (
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart
                    data={analytics.parcelBalanceData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E5EAF0"
                    />
                    <XAxis
                      dataKey="direction"
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={{ stroke: '#E5EAF0' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F8FAFC' }}
                      formatter={(value) => [`${value} parcels`, 'Count']}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E5EAF0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Parcels"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={72}
                    >
                      {analytics.parcelBalanceData.map((entry) => (
                        <Cell key={entry.direction} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="flex items-center justify-between rounded-xl border border-[#E5EAF0] bg-[#F5F7FA] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF3FF] text-[#1677E8]">
                    <ArrowDownToLine className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Incoming Parcels (Destination Hub)
                    </p>
                    <p className="text-xl font-bold text-[#111827]">
                      {isLoading ? '—' : analytics.incomingCount}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#64748B]">
                  {analytics.inboundManifestCount} manifests
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#E5EAF0] bg-[#F5F7FA] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#10B981]">
                    <ArrowUpFromLine className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Outgoing Parcels (Origin Hub)
                    </p>
                    <p className="text-xl font-bold text-[#111827]">
                      {isLoading ? '—' : analytics.outgoingCount}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#64748B]">
                  {analytics.outboundManifestCount} manifests
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
