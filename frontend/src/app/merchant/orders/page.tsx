'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Package,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getCustomerOrders } from '@/api/services/orders.api';
import { fetchMyMerchantApplications } from '@/api/services/organization.api';
import type { DeliveryOrder } from '@/types/order.types';
import type { MerchantApplicationResponse } from '@/types/organization.types';

const PAGE_SIZE = 15;

const EXCEPTION_ORDER_STATUSES = [
  'DELIVERY_FAILED',
  'PENDING_DISPATCHER_DECISION',
  'RETURN_TO_SENDER',
  'RETURNED_TO_SENDER',
  'CANCELLED',
];

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'ACTIVE_GROUP', label: 'Active Shipments' },
  { value: 'EXCEPTIONS_GROUP', label: 'Exceptions Only' },
  { value: 'CREATED', label: 'Created' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PICKUP_ASSIGNED', label: 'Pickup Assigned' },
  { value: 'PICKED_UP', label: 'Picked Up' },
  { value: 'AT_ORIGIN_BRANCH', label: 'At Origin Branch' },
  { value: 'IN_TRANSIT', label: 'In Transit' },
  { value: 'AT_DESTINATION_BRANCH', label: 'At Destination Branch' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'DELIVERY_FAILED', label: 'Delivery Failed' },
  { value: 'PENDING_DISPATCHER_DECISION', label: 'Pending Dispatcher Decision' },
  { value: 'RETURN_TO_SENDER', label: 'Return to Sender' },
  { value: 'RETURNED_TO_SENDER', label: 'Returned to Sender' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

type PaymentFilter = 'ALL' | 'COD' | 'PREPAID';
type SortOption = 'NEWEST' | 'OLDEST' | 'FEE_DESC';

function isExceptionStatus(status?: string): boolean {
  return EXCEPTION_ORDER_STATUSES.includes((status || '').toUpperCase());
}

function isDeliveredStatus(status?: string): boolean {
  return (status || '').toUpperCase() === 'DELIVERED';
}

function isActiveStatus(status?: string): boolean {
  const s = (status || '').toUpperCase();
  return Boolean(s) && s !== 'DELIVERED' && !EXCEPTION_ORDER_STATUSES.includes(s);
}

function getStatusBadgeModifier(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'DELIVERED') return 'merchant-status-badge--delivered';
  if (EXCEPTION_ORDER_STATUSES.includes(s)) return 'merchant-status-badge--exception';
  if (['CREATED', 'CONFIRMED'].includes(s)) return 'merchant-status-badge--created';
  return 'merchant-status-badge--active';
}

function formatParcelSize(size?: string): string {
  const map: Record<string, string> = {
    SMALL: 'Small',
    MEDIUM: 'Medium',
    LARGE: 'Large',
    EXTRA_LARGE: 'Extra Large',
  };
  return size ? map[size] || size : '—';
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime(dateStr?: string): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function MerchantOrdersPage() {
  const user = useAuthStore((s) => s.user);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('NEWEST');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const { data: applications = [], isLoading: appsLoading } = useQuery<
    MerchantApplicationResponse[]
  >({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const {
    data: orders = [],
    isLoading: ordersLoading,
    isFetching: ordersFetching,
    isError: ordersError,
    error: ordersErrorObj,
    refetch,
  } = useQuery<DeliveryOrder[]>({
    queryKey: ['merchant', 'orders', user?.userId],
    queryFn: () => getCustomerOrders(),
    enabled: !!user?.userId,
    retry: false,
  });

  const approvedApp = applications.find((a) => a.status === 'APPROVED') || null;
  const latestApp = approvedApp || applications[0] || null;
  const isApproved = Boolean(approvedApp);
  const isPending =
    !isApproved &&
    (latestApp?.status === 'PENDING' || latestApp?.status === 'MORE_INFORMATION_REQUIRED');
  const isBlockedStatus =
    !isApproved &&
    (latestApp?.status === 'REJECTED' ||
      latestApp?.status === 'SUSPENDED' ||
      latestApp?.status === 'TERMINATED');
  const hasNoApplication = !appsLoading && applications.length === 0;

  const counts = useMemo(() => {
    let active = 0;
    let delivered = 0;
    let exceptions = 0;
    for (const o of orders) {
      if (isDeliveredStatus(o.status)) delivered += 1;
      else if (isExceptionStatus(o.status)) exceptions += 1;
      else active += 1;
    }
    return {
      total: orders.length,
      active,
      delivered,
      exceptions,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = orders.filter((order) => {
      const s = (order.status || '').toUpperCase();
      let matchStatus = true;
      if (statusFilter === 'ACTIVE_GROUP') matchStatus = isActiveStatus(s);
      else if (statusFilter === 'EXCEPTIONS_GROUP') matchStatus = isExceptionStatus(s);
      else if (statusFilter !== 'ALL') matchStatus = s === statusFilter;

      if (!matchStatus) return false;

      if (paymentFilter !== 'ALL') {
        const pm = (order.paymentMethod || '').toUpperCase();
        if (pm !== paymentFilter) return false;
      }

      if (!q) return true;
      return Boolean(
        order.trackingNumber?.toLowerCase().includes(q) ||
          order.batchCode?.toLowerCase().includes(q) ||
          order.dropoffContactName?.toLowerCase().includes(q) ||
          order.dropoffContactPhone?.toLowerCase().includes(q) ||
          order.dropoffCity?.toLowerCase().includes(q) ||
          order.dropoffPostalCode?.toLowerCase().includes(q) ||
          order.pickupCity?.toLowerCase().includes(q) ||
          order.pickupPostalCode?.toLowerCase().includes(q) ||
          order.parcelDescription?.toLowerCase().includes(q) ||
          order.dropoffAddress?.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'FEE_DESC') {
        return Number(b.deliveryFee ?? 0) - Number(a.deliveryFee ?? 0);
      }
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return sortBy === 'OLDEST' ? ta - tb : tb - ta;
    });
  }, [orders, statusFilter, paymentFilter, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    sortBy !== 'NEWEST';

  const handleSearch = (v: string) => {
    setSearchQuery(v);
    setPage(1);
  };

  const handleStatusFilter = (v: string) => {
    setStatusFilter(v);
    setPage(1);
  };

  const handlePaymentFilter = (v: PaymentFilter) => {
    setPaymentFilter(v);
    setPage(1);
  };

  const handleSort = (v: SortOption) => {
    setSortBy(v);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPaymentFilter('ALL');
    setSortBy('NEWEST');
    setPage(1);
  };

  const handleCopyTracking = async (id: string | number, trackingNumber: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures without showing false confirmation
    }
  };

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) return;
    const headers = [
      'Tracking Number',
      'Order ID',
      'Status',
      'Recipient Name',
      'Recipient Phone',
      'Pickup City',
      'Pickup Postal',
      'Destination City',
      'Destination Postal',
      'Parcel Size',
      'Weight (kg)',
      'Fragile',
      'Payment Method',
      'COD Amount',
      'Delivery Fee',
      'Currency',
      'Created At',
    ];
    const rows = filteredOrders.map((o) =>
      [
        o.trackingNumber,
        o.id,
        o.status,
        o.dropoffContactName,
        o.dropoffContactPhone,
        o.pickupCity,
        o.pickupPostalCode,
        o.dropoffCity,
        o.dropoffPostalCode,
        o.parcelSize,
        o.weightKg,
        o.fragile ? 'Yes' : 'No',
        o.paymentMethod,
        o.codAmount ?? 0,
        o.deliveryFee ?? 0,
        o.currency || 'LKR',
        o.createdAt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `swiftdrop-merchant-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const kpiCards = [
    {
      key: 'ALL',
      label: 'Total Orders',
      value: counts.total,
      sub: 'All recorded shipments',
      icon: Package,
      tone: 'blue' as const,
      selected: statusFilter === 'ALL',
    },
    {
      key: 'ACTIVE_GROUP',
      label: 'Active',
      value: counts.active,
      sub: 'In progress & out for delivery',
      icon: Clock,
      tone: 'amber' as const,
      selected: statusFilter === 'ACTIVE_GROUP',
    },
    {
      key: 'DELIVERED',
      label: 'Delivered',
      value: counts.delivered,
      sub: 'Completed handovers',
      icon: CheckCircle2,
      tone: 'emerald' as const,
      selected: statusFilter === 'DELIVERED',
    },
    {
      key: 'EXCEPTIONS_GROUP',
      label: 'Exceptions',
      value: counts.exceptions,
      sub: 'Failed, returned or cancelled',
      icon: AlertTriangle,
      tone: 'rose' as const,
      selected: statusFilter === 'EXCEPTIONS_GROUP',
    },
  ];

  const quickTabs = [
    { key: 'ALL', label: 'All', count: counts.total },
    { key: 'ACTIVE_GROUP', label: 'Active', count: counts.active },
    { key: 'DELIVERED', label: 'Delivered', count: counts.delivered },
    { key: 'EXCEPTIONS_GROUP', label: 'Exceptions', count: counts.exceptions },
  ];

  return (
    <div className="merchant-orders-page">
      {/* Page Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">My Orders</h1>
          <p className="merchant-page-header__subtitle">
            Manage, search, and track all delivery orders placed through your merchant account.
          </p>
        </div>

        <div className="merchant-page-header__actions">
          {filteredOrders.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="merchant-secondary-btn"
              title="Export filtered orders to CSV"
            >
              <Download size={15} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={ordersFetching}
            className="merchant-secondary-btn"
          >
            <RefreshCw
              size={15}
              className={ordersFetching ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            <span>{ordersFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          {isApproved || appsLoading ? (
            <Link href="/merchant/orders/create" className="merchant-primary-btn">
              <PlusCircle size={16} aria-hidden="true" />
              <span>New Order</span>
            </Link>
          ) : (
            <Link
              href={hasNoApplication ? '/merchant-register' : '/merchant/application-status'}
              className="merchant-primary-btn"
            >
              <span>{hasNoApplication ? 'Register Business' : 'Application Status'}</span>
            </Link>
          )}
        </div>
      </header>

      {/* Approval Status Banner */}
      {!appsLoading && (isPending || isBlockedStatus || hasNoApplication) && (
        <div
          className={`merchant-orders-banner ${
            isPending || hasNoApplication
              ? 'merchant-orders-banner--warning'
              : 'merchant-orders-banner--danger'
          }`}
        >
          <div className="merchant-orders-banner__left">
            {isPending || hasNoApplication ? (
              <Clock className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            ) : (
              <XCircle className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            )}
            <div>
              <p className="merchant-orders-banner__title">
                {hasNoApplication
                  ? 'Merchant Registration Incomplete'
                  : latestApp?.status === 'MORE_INFORMATION_REQUIRED'
                    ? 'Additional Information Requested'
                    : isPending
                      ? 'Merchant Application Pending Review'
                      : latestApp?.status === 'SUSPENDED'
                        ? 'Merchant Account Suspended'
                        : latestApp?.status === 'TERMINATED'
                          ? 'Merchant Account Terminated'
                          : 'Merchant Application Rejected'}
              </p>
              <p className="merchant-orders-banner__desc">
                {hasNoApplication
                  ? 'Submit your business details to unlock commercial order creation and saved pickup locations.'
                  : latestApp?.status === 'MORE_INFORMATION_REQUIRED'
                    ? latestApp.infoRequestMessage ||
                      'Head Office requested additional details before approval.'
                    : isPending
                      ? 'Your merchant application is under review. Order creation will unlock automatically once approved.'
                      : `Reason: ${
                          latestApp?.rejectionReason ||
                          latestApp?.suspensionReason ||
                          'Please contact Head Office support.'
                        }`}
              </p>
            </div>
          </div>

          <Link
            href={hasNoApplication ? '/merchant-register' : '/merchant/application-status'}
            className="merchant-secondary-btn"
          >
            <span>{hasNoApplication ? 'Complete Registration' : 'View Status'}</span>
          </Link>
        </div>
      )}

      {/* 4-Column Interactive KPI Cards */}
      {!ordersLoading && !ordersError && (
        <section className="merchant-orders-kpi-grid" aria-label="Order summary metrics">
          {kpiCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <button
                key={stat.key}
                type="button"
                onClick={() => handleStatusFilter(stat.key)}
                aria-pressed={stat.selected}
                className={`merchant-orders-kpi ${
                  stat.selected ? 'merchant-orders-kpi--selected' : ''
                }`}
              >
                <div className="merchant-orders-kpi__content">
                  <span className="merchant-orders-kpi__label">{stat.label}</span>
                  <span
                    className={`merchant-orders-kpi__value merchant-orders-kpi__value--${stat.tone}`}
                  >
                    {stat.value}
                  </span>
                  <span className="merchant-orders-kpi__sub">{stat.sub}</span>
                </div>
                <div className={`merchant-orders-kpi__icon merchant-orders-kpi__icon--${stat.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Shipment Ledger Card */}
      <section className="merchant-orders-ledger" aria-label="Merchant shipments ledger">
        {/* Quick Status Tabs */}
        <div className="merchant-orders-tabs">
          <div className="merchant-orders-tab-group" role="tablist" aria-label="Order category tabs">
            {quickTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleStatusFilter(tab.key)}
                  className={`merchant-orders-tab ${active ? 'merchant-orders-tab--active' : ''}`}
                >
                  <span>{tab.label}</span>
                  <span className="merchant-orders-tab__count">{tab.count}</span>
                </button>
              );
            })}
          </div>
          <span className="merchant-orders-ledger__meta">
            {ordersLoading
              ? 'Loading shipments…'
              : `Showing ${filteredOrders.length} of ${orders.length} ${
                  orders.length === 1 ? 'shipment' : 'shipments'
                }`}
          </span>
        </div>

        {/* Search, Status, Payment & Sort Toolbar */}
        <div className="merchant-orders-toolbar">
          <div className="merchant-orders-search">
            <Search className="merchant-orders-search__icon h-4 w-4" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search tracking #, recipient, phone, city, or postal code…"
              aria-label="Search merchant orders"
              className="merchant-orders-search__input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearch('')}
                aria-label="Clear search query"
                className="merchant-orders-search__clear"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="merchant-orders-filters">
            <select
              value={statusFilter}
              onChange={(e) => handleStatusFilter(e.target.value)}
              aria-label="Filter by shipment status"
              className="merchant-orders-select"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => handlePaymentFilter(e.target.value as PaymentFilter)}
              aria-label="Filter by payment method"
              className="merchant-orders-select"
            >
              <option value="ALL">All Payments</option>
              <option value="COD">COD Only</option>
              <option value="PREPAID">Prepaid Only</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => handleSort(e.target.value as SortOption)}
              aria-label="Sort orders"
              className="merchant-orders-select"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
              <option value="FEE_DESC">Highest Fee</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="merchant-orders-reset-btn"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Ledger Body */}
        {ordersError ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="merchant-state-panel__title">Could not load your orders</h2>
            <p className="merchant-state-panel__desc">
              {(ordersErrorObj as Error)?.message ||
                'Order Service is temporarily unavailable. Please try refreshing.'}
            </p>
            <button type="button" onClick={() => refetch()} className="merchant-secondary-btn">
              <RefreshCw className="h-4 w-4" />
              <span>Try Again</span>
            </button>
          </div>
        ) : ordersLoading ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <RefreshCw className="h-6 w-6 animate-spin" />
            </div>
            <h2 className="merchant-state-panel__title">Loading shipment ledger…</h2>
            <p className="merchant-state-panel__desc">
              Fetching your commercial delivery records from the SwiftDrop Order Service.
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <Package className="h-6 w-6" />
            </div>
            <h2 className="merchant-state-panel__title">
              {orders.length === 0 ? 'No orders yet' : 'No matching shipments found'}
            </h2>
            <p className="merchant-state-panel__desc">
              {orders.length === 0
                ? 'Book your first commercial delivery to start tracking couriers, hubs, and COD settlements.'
                : 'No orders match your current search or filter criteria. Try clearing or broadening your filters.'}
            </p>
            {orders.length === 0 && isApproved ? (
              <Link href="/merchant/orders/create" className="merchant-primary-btn">
                <PlusCircle className="h-4 w-4" />
                <span>Create First Order</span>
              </Link>
            ) : hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="merchant-secondary-btn"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Clear All Filters</span>
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="merchant-table-wrap">
              <table className="merchant-table">
                <thead>
                  <tr>
                    <th>Tracking #</th>
                    <th>Recipient</th>
                    <th>Route</th>
                    <th>Parcel</th>
                    <th>Fee &amp; Payment</th>
                    <th>Created</th>
                    <th>Status</th>
                    <th className="merchant-table__actions-head">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedOrders.map((order) => {
                    const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';
                    const isCopied = copiedId === order.id;
                    return (
                      <tr key={order.id}>
                        <td>
                          <div className="merchant-orders-tracking-cell">
                            <Link
                              href={`/merchant/orders/${order.id}`}
                              className="merchant-orders-tracking-link"
                            >
                              {order.trackingNumber}
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleCopyTracking(order.id, order.trackingNumber)}
                              className="merchant-orders-copy-btn"
                              title="Copy tracking number"
                              aria-label={`Copy tracking number ${order.trackingNumber}`}
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          {order.batchCode && (
                            <div className="merchant-bulk-order-badge" title="Merchant single-courier pickup batch">
                              Batch: {order.batchCode}
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="merchant-table__primary">
                            {order.dropoffContactName || '—'}
                          </div>
                          {order.dropoffContactPhone && (
                            <div className="merchant-table__secondary">
                              {order.dropoffContactPhone}
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="merchant-table__primary">
                            {order.pickupCity || 'Origin'} → {order.dropoffCity || 'Destination'}
                          </div>
                          <div className="merchant-table__secondary">
                            {order.pickupPostalCode || '—'} → {order.dropoffPostalCode || '—'}
                          </div>
                        </td>

                        <td>
                          <div className="merchant-table__primary">
                            <span>{formatParcelSize(order.parcelSize)}</span>
                            {order.fragile && (
                              <span className="merchant-orders-mini-pill merchant-orders-mini-pill--fragile">
                                Fragile
                              </span>
                            )}
                          </div>
                          <div className="merchant-table__secondary">
                            {order.weightKg ?? 0} kg
                            {order.parcelDescription ? ` · ${order.parcelDescription}` : ''}
                          </div>
                        </td>

                        <td>
                          <div className="merchant-table__charge">
                            {order.currency || 'LKR'}{' '}
                            {Number(order.deliveryFee ?? 0).toLocaleString()}
                          </div>
                          <div>
                            <span
                              className={`merchant-orders-mini-pill ${
                                isCod
                                  ? 'merchant-orders-mini-pill--cod'
                                  : 'merchant-orders-mini-pill--prepaid'
                              }`}
                            >
                              {isCod
                                ? typeof order.codAmount === 'number' && order.codAmount > 0
                                  ? `COD · ${Number(order.codAmount).toLocaleString()}`
                                  : 'COD'
                                : 'Prepaid'}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="merchant-table__primary">
                            {formatDate(order.createdAt)}
                          </div>
                          {formatTime(order.createdAt) && (
                            <div className="merchant-table__secondary">
                              {formatTime(order.createdAt)}
                            </div>
                          )}
                        </td>

                        <td>
                          <span
                            className={`merchant-status-badge ${getStatusBadgeModifier(
                              order.status
                            )}`}
                          >
                            {(order.statusLabel || order.status || '').replace(/_/g, ' ')}
                          </span>
                        </td>

                        <td className="merchant-table__actions-cell">
                          <div className="merchant-table__actions">
                            <Link
                              href={`/merchant/tracking?trackingNumber=${encodeURIComponent(
                                order.trackingNumber
                              )}`}
                              className="merchant-action-chip merchant-action-chip--primary"
                            >
                              <span>Track</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                            <Link
                              href={`/merchant/orders/${order.id}`}
                              className="merchant-action-chip"
                            >
                              Details
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="merchant-orders-pagination">
                <span>
                  Showing <strong>{(safePage - 1) * PAGE_SIZE + 1}</strong>–
                  <strong>{Math.min(safePage * PAGE_SIZE, filteredOrders.length)}</strong> of{' '}
                  <strong>{filteredOrders.length}</strong> shipments
                </span>
                <div className="merchant-orders-pagination__controls">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="merchant-orders-page-btn"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Prev</span>
                  </button>
                  <span className="merchant-orders-page-indicator">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="merchant-orders-page-btn"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
