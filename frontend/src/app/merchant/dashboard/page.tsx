'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Loader2,
  MapPin,
  Package,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getCustomerOrders } from '@/api/services/orders.api';
import { fetchMyMerchantApplications } from '@/api/services/organization.api';
import type { OrderResponse } from '@/types/order.types';
import type { MerchantApplicationResponse } from '@/types/organization.types';

const ACTIVE_ORDER_STATUSES = [
  'CREATED',
  'CONFIRMED',
  'PICKUP_ASSIGNED',
  'PICKED_UP',
  'AT_ORIGIN_BRANCH',
  'IN_TRANSIT',
  'AT_DESTINATION_BRANCH',
  'OUT_FOR_DELIVERY',
];

const EXCEPTION_ORDER_STATUSES = [
  'DELIVERY_FAILED',
  'PENDING_DISPATCHER_DECISION',
  'RETURN_TO_SENDER',
  'RETURNED_TO_SENDER',
  'CANCELLED',
];

function getStatusBadgeModifier(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'DELIVERED') {
    return 'merchant-status-badge--delivered';
  }
  if (EXCEPTION_ORDER_STATUSES.includes(s)) {
    return 'merchant-status-badge--exception';
  }
  if (['CREATED', 'CONFIRMED'].includes(s)) {
    return 'merchant-status-badge--created';
  }
  return 'merchant-status-badge--active';
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatPickupMethod(method?: string): string {
  const m = (method || '').toUpperCase();
  if (m === 'BRANCH_DROPOFF') return 'Branch Drop-off';
  if (m === 'COURIER_PICKUP') return 'Courier Pickup';
  return method || 'Standard Pickup';
}

export default function MerchantDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const currentDate = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date()),
    []
  );

  // 1. Check merchant onboarding application status from Organization Service
  const {
    data: applications = [],
    isLoading: appsLoading,
    isFetching: appsFetching,
    isError: appsError,
    refetch: refetchApps,
  } = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: () => fetchMyMerchantApplications(),
    enabled: !!user?.userId,
    retry: false,
  });

  // 2. Fetch merchant's shipment orders from Order Service
  const {
    data: orders = [],
    isLoading: ordersLoading,
    isFetching: ordersFetching,
    isError: ordersError,
    error: ordersErrorObj,
    refetch: refetchOrders,
  } = useQuery<OrderResponse[]>({
    queryKey: ['merchant', 'orders', user?.userId],
    queryFn: () => getCustomerOrders(),
    enabled: !!user?.userId,
    retry: false,
  });

  const isRefreshing = appsFetching || ordersFetching;

  const approvedApp = applications.find((a) => a.status === 'APPROVED') || null;
  const latestApp = approvedApp || applications[0] || null;
  const isPendingApproval =
    latestApp &&
    (latestApp.status === 'PENDING' || latestApp.status === 'MORE_INFORMATION_REQUIRED') &&
    !approvedApp;
  const isRejectedApproval =
    latestApp &&
    (latestApp.status === 'REJECTED' ||
      latestApp.status === 'SUSPENDED' ||
      latestApp.status === 'TERMINATED') &&
    !approvedApp;

  // Compute shipment and operational metrics from real Order Service data
  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const pendingDeliveries = orders.filter((o) =>
      ACTIVE_ORDER_STATUSES.includes((o.status || '').toUpperCase())
    ).length;
    const completedDeliveries = orders.filter(
      (o) => (o.status || '').toUpperCase() === 'DELIVERED'
    ).length;
    const failedOrCancelled = orders.filter((o) =>
      EXCEPTION_ORDER_STATUSES.includes((o.status || '').toUpperCase())
    ).length;

    const finalizedCount = completedDeliveries + failedOrCancelled;
    const successRate =
      finalizedCount > 0 ? Math.round((completedDeliveries / finalizedCount) * 100) : null;

    const totalFees = orders.reduce((acc, o) => acc + Number(o.deliveryFee ?? 0), 0);

    return {
      totalOrders,
      pendingDeliveries,
      completedDeliveries,
      failedOrCancelled,
      successRate,
      totalFees,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = orders.filter((order) => {
      const normalizedStatus = (order.status || '').toUpperCase();
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'PENDING' && ACTIVE_ORDER_STATUSES.includes(normalizedStatus)) ||
        (statusFilter === 'COMPLETED' && normalizedStatus === 'DELIVERED') ||
        (statusFilter === 'EXCEPTIONS' && EXCEPTION_ORDER_STATUSES.includes(normalizedStatus)) ||
        normalizedStatus === statusFilter;

      if (!q) return matchesStatus;
      return (
        matchesStatus &&
        Boolean(
          order.trackingNumber?.toLowerCase().includes(q) ||
            order.dropoffContactName?.toLowerCase().includes(q) ||
            order.dropoffCity?.toLowerCase().includes(q) ||
            order.parcelDescription?.toLowerCase().includes(q)
        )
      );
    });

    return [...matched].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, [orders, statusFilter, searchQuery]);

  // Approval-gated onboarding status view for unapproved / pending / rejected / suspended merchants
  if (!appsLoading && (isPendingApproval || isRejectedApproval)) {
    const isWarningState = Boolean(isPendingApproval);
    return (
      <div className="merchant-dashboard merchant-dashboard--narrow">
        <header className="merchant-page-header">
          <div className="merchant-page-header__title-group">
            <h1 className="merchant-page-header__title">Merchant Onboarding Status</h1>
            <p className="merchant-page-header__subtitle">
              Track your business verification and Head Office approval progress.
            </p>
          </div>
          <div className="merchant-page-header__actions">
            <button
              type="button"
              onClick={() => refetchApps()}
              disabled={appsFetching}
              className="merchant-secondary-btn"
            >
              <RefreshCw
                size={16}
                className={appsFetching ? 'dispatcher-overview__refresh-icon--spinning' : undefined}
                aria-hidden="true"
              />
              <span>{appsFetching ? 'Checking…' : 'Refresh Status'}</span>
            </button>
          </div>
        </header>

        <section
          className={`merchant-surface-card merchant-onboarding-card ${
            isWarningState
              ? 'merchant-onboarding-card--warning'
              : 'merchant-onboarding-card--danger'
          }`}
        >
          <div className="merchant-onboarding-card__layout">
            <div
              className={`merchant-onboarding-card__icon ${
                isWarningState
                  ? 'merchant-onboarding-card__icon--warning'
                  : 'merchant-onboarding-card__icon--danger'
              }`}
            >
              {isWarningState ? <Clock size={24} /> : <ShieldAlert size={24} />}
            </div>

            <div className="merchant-onboarding-card__body">
              <div className="merchant-onboarding-card__top">
                <span className="merchant-onboarding-card__eyebrow">Application Review</span>
                <span
                  className={`merchant-status-badge ${
                    isWarningState
                      ? 'merchant-status-badge--active'
                      : 'merchant-status-badge--exception'
                  }`}
                >
                  {latestApp.statusLabel || latestApp.status.replace(/_/g, ' ')}
                </span>
              </div>

              <h2 className="merchant-onboarding-card__title">
                {latestApp.status === 'MORE_INFORMATION_REQUIRED'
                  ? 'Additional Information Requested'
                  : isWarningState
                    ? 'Your Merchant Application is Under Review'
                    : latestApp.status === 'SUSPENDED'
                      ? 'Merchant Account Suspended'
                      : latestApp.status === 'TERMINATED'
                        ? 'Merchant Account Terminated'
                        : 'Merchant Application Requires Attention'}
              </h2>

              <p className="merchant-onboarding-card__desc">
                {latestApp.status === 'MORE_INFORMATION_REQUIRED'
                  ? latestApp.infoRequestMessage ||
                    'Head Office Administration requested additional details before approving your application.'
                  : isWarningState
                    ? 'Head Office Administration is currently verifying your business registration and operating branch details. Full merchant shipment dispatch and API access will unlock automatically once approved.'
                    : `Your merchant application (${latestApp.id}) is currently ${latestApp.status.toLowerCase()}. Reason: ${
                        latestApp.rejectionReason ||
                        latestApp.suspensionReason ||
                        'Please contact Head Office support.'
                      }`}
              </p>

              <div className="merchant-onboarding-card__meta-grid">
                <div>
                  <span className="merchant-onboarding-card__meta-label">Application Code</span>
                  <span className="merchant-onboarding-card__meta-value merchant-onboarding-card__meta-value--mono">
                    {latestApp.id}
                  </span>
                </div>
                <div>
                  <span className="merchant-onboarding-card__meta-label">Business Name</span>
                  <span className="merchant-onboarding-card__meta-value">
                    {latestApp.businessName}
                  </span>
                </div>
                <div>
                  <span className="merchant-onboarding-card__meta-label">Category</span>
                  <span className="merchant-onboarding-card__meta-value">
                    {latestApp.categoryLabel || latestApp.category}
                  </span>
                </div>
                <div>
                  <span className="merchant-onboarding-card__meta-label">Submitted Date</span>
                  <span className="merchant-onboarding-card__meta-value">
                    {formatDate(latestApp.submittedAt)}
                  </span>
                </div>
              </div>

              <div className="merchant-onboarding-card__actions">
                <button
                  type="button"
                  onClick={() => refetchApps()}
                  className="merchant-primary-btn"
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  <span>Refresh Approval Status</span>
                </button>
                <Link href="/merchant/application-status" className="merchant-secondary-btn">
                  <FileText size={15} aria-hidden="true" />
                  <span>View Application Details</span>
                </Link>
                <Link href="/merchant/tracking" className="merchant-secondary-btn">
                  <Compass size={15} aria-hidden="true" />
                  <span>Track Existing Parcels</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const businessInitials =
    (latestApp?.businessName || user?.fullName || 'SD')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'SD';

  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'ALL';

  const kpiCards = [
    {
      key: 'ALL',
      label: 'Total Orders',
      value: ordersLoading ? '…' : ordersError ? '—' : metrics.totalOrders,
      description: 'All booked merchant parcels',
      icon: Package,
      iconTone: 'blue' as const,
      valueTone: 'navy' as const,
      selected: statusFilter === 'ALL',
    },
    {
      key: 'PENDING',
      label: 'Pending Deliveries',
      value: ordersLoading ? '…' : ordersError ? '—' : metrics.pendingDeliveries,
      description: 'In transit or awaiting pickup',
      icon: Clock,
      iconTone: 'amber' as const,
      valueTone: 'amber' as const,
      selected: statusFilter === 'PENDING',
    },
    {
      key: 'COMPLETED',
      label: 'Completed Deliveries',
      value: ordersLoading ? '…' : ordersError ? '—' : metrics.completedDeliveries,
      description: 'Verified proof of delivery',
      icon: CheckCircle2,
      iconTone: 'emerald' as const,
      valueTone: 'emerald' as const,
      selected: statusFilter === 'COMPLETED',
    },
    {
      key: 'EXCEPTIONS',
      label: 'Exceptions / RTS',
      value: ordersLoading ? '…' : ordersError ? '—' : metrics.failedOrCancelled,
      description: 'Failed, cancelled, or returned',
      icon: AlertTriangle,
      iconTone: 'rose' as const,
      valueTone: 'rose' as const,
      selected: statusFilter === 'EXCEPTIONS',
    },
  ];

  return (
    <div className="merchant-dashboard">
      {/* 1. Unified Page Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">Merchant Operations Dashboard</h1>
          <p className="merchant-page-header__subtitle">
            Welcome back, {user?.fullName || 'Merchant Partner'}
            {latestApp?.businessName ? ` · ${latestApp.businessName}` : ''} — monitor outbound
            shipments and dispatch operations.
          </p>
        </div>

        <div className="merchant-page-header__actions">
          <div className="merchant-date-badge" title="Current operations date">
            <Calendar size={15} className="merchant-date-badge__icon" aria-hidden="true" />
            <span>{currentDate}</span>
          </div>

          <button
            type="button"
            className="merchant-secondary-btn"
            onClick={() => {
              refetchOrders();
              refetchApps();
            }}
            disabled={isRefreshing}
            aria-label="Sync merchant shipments"
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? 'dispatcher-overview__refresh-icon--spinning' : undefined}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Syncing…' : 'Sync Shipments'}</span>
          </button>

          <Link href="/merchant/orders/create" className="merchant-primary-btn">
            <PlusCircle size={16} aria-hidden="true" />
            <span>Create New Order</span>
          </Link>
        </div>
      </header>

      {/* 2. Verified Merchant Partner Hero Card (Non-Redundant Executive Snapshot) */}
      {latestApp && latestApp.status === 'APPROVED' && (
        <section
          className="merchant-surface-card merchant-hero-card"
          aria-label="Verified merchant details"
        >
          <div className="merchant-hero-card__left">
            <div className="merchant-dash-hero-avatar" aria-hidden="true">
              {businessInitials}
            </div>
            <div className="merchant-hero-card__info">
              <div className="merchant-hero-card__badges">
                <span className="merchant-badge merchant-badge--verified">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Approved Partner
                </span>
                <span className="merchant-badge merchant-badge--code">{latestApp.id}</span>
              </div>
              <h2 className="merchant-hero-card__name">{latestApp.businessName}</h2>
              <div className="merchant-hero-card__meta">
                <span>{latestApp.categoryLabel || latestApp.category}</span>
                {latestApp.businessAddress?.city && (
                  <>
                    <span className="merchant-hero-card__dot">·</span>
                    <MapPin size={14} color="#94a3b8" aria-hidden="true" />
                    <span>{latestApp.businessAddress.city}</span>
                  </>
                )}
                {latestApp.businessAddress?.nearestBranch && (
                  <>
                    <span className="merchant-hero-card__dot">·</span>
                    <span>Hub: {latestApp.businessAddress.nearestBranch}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="merchant-hero-card__right">
            <div className="merchant-hero-stats-pill">
              <div className="merchant-pill-stat">
                <span className="merchant-pill-stat__label">Success Rate</span>
                <span className="merchant-pill-stat__value merchant-pill-stat__value--success">
                  {ordersLoading
                    ? '…'
                    : metrics.successRate !== null
                      ? `${metrics.successRate}%`
                      : '—'}
                </span>
              </div>
              <div className="merchant-pill-divider" />
              <div className="merchant-pill-stat">
                <span className="merchant-pill-stat__label">Total Fees</span>
                <span className="merchant-pill-stat__value">
                  {ordersLoading ? '…' : `LKR ${metrics.totalFees.toLocaleString()}`}
                </span>
              </div>
              <div className="merchant-pill-divider" />
              <div className="merchant-pill-stat">
                <span className="merchant-pill-stat__label">Daily Tier</span>
                <span className="merchant-pill-stat__value" style={{ fontSize: '0.95rem' }}>
                  {latestApp.expectedDailyVolume || 'Standard'}
                </span>
              </div>
            </div>

            <div className="merchant-dash-hero-actions">
              <Link href="/merchant/profile/business" className="merchant-profile-link">
                <span>Business Profile</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {!appsLoading && !appsError && applications.length === 0 && (
        <div className="merchant-alert-banner" role="status">
          <AlertTriangle size={18} className="merchant-alert-banner__icon" aria-hidden="true" />
          <span>
            No merchant onboarding application is linked to your account yet. Complete{' '}
            <Link href="/merchant-register" className="merchant-alert-banner__link">
              merchant registration
            </Link>{' '}
            to unlock order creation and pickup locations.
          </span>
        </div>
      )}

      {appsError && (
        <div className="merchant-alert-banner" role="status">
          <AlertTriangle size={18} className="merchant-alert-banner__icon" aria-hidden="true" />
          <span>
            Organization Service merchant profile status is temporarily unreachable; displaying live
            Order Service shipments.
          </span>
        </div>
      )}

      {/* 3. Interactive KPI Summary Grid (click any card to filter the shipment feed) */}
      <section className="merchant-dash-kpi-grid" aria-label="Merchant shipment statistics">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              aria-pressed={card.selected}
              className={`merchant-dash-kpi ${card.selected ? 'merchant-dash-kpi--selected' : ''}`}
            >
              <div className="merchant-dash-kpi__top">
                <div>
                  <span className="merchant-dash-kpi__label">{card.label}</span>
                  <span
                    className={`merchant-dash-kpi__value merchant-dash-kpi__value--${card.valueTone}`}
                  >
                    {card.value}
                  </span>
                </div>
                <div
                  className={`merchant-dash-kpi__icon merchant-dash-kpi__icon--${card.iconTone}`}
                  aria-hidden="true"
                >
                  <Icon size={20} strokeWidth={2.2} />
                </div>
              </div>
              <span className="merchant-dash-kpi__desc">{card.description}</span>
            </button>
          );
        })}
      </section>

      {/* 4. Merchant Quick Actions (4 Core Operational Shortcuts) */}
      <section className="merchant-dash-quick-grid" aria-label="Merchant quick actions">
        <Link href="/merchant/orders/create" className="merchant-quick-card">
          <div className="merchant-quick-card__icon merchant-quick-card__icon--blue">
            <PlusCircle size={20} aria-hidden="true" />
          </div>
          <div className="merchant-quick-card__content">
            <div className="merchant-quick-card__title">Dispatch Shipment</div>
            <div className="merchant-quick-card__desc">
              Calculate rates &amp; book courier pickup
            </div>
          </div>
          <ArrowRight size={16} className="merchant-quick-card__arrow" aria-hidden="true" />
        </Link>

        <Link href="/merchant/orders" className="merchant-quick-card">
          <div className="merchant-quick-card__icon merchant-quick-card__icon--green">
            <FileText size={20} aria-hidden="true" />
          </div>
          <div className="merchant-quick-card__content">
            <div className="merchant-quick-card__title">Shipment Ledger</div>
            <div className="merchant-quick-card__desc">
              Search orders, export CSV &amp; manage status
            </div>
          </div>
          <ArrowRight size={16} className="merchant-quick-card__arrow" aria-hidden="true" />
        </Link>

        <Link href="/merchant/tracking" className="merchant-quick-card">
          <div className="merchant-quick-card__icon merchant-quick-card__icon--cyan">
            <Compass size={20} aria-hidden="true" />
          </div>
          <div className="merchant-quick-card__content">
            <div className="merchant-quick-card__title">Milestone Tracker</div>
            <div className="merchant-quick-card__desc">
              Monitor real-time hub scans &amp; ETAs
            </div>
          </div>
          <ArrowRight size={16} className="merchant-quick-card__arrow" aria-hidden="true" />
        </Link>

        <Link href="/merchant/pickup-locations" className="merchant-quick-card">
          <div className="merchant-quick-card__icon merchant-quick-card__icon--indigo">
            <MapPin size={20} aria-hidden="true" />
          </div>
          <div className="merchant-quick-card__content">
            <div className="merchant-quick-card__title">Pickup Locations</div>
            <div className="merchant-quick-card__desc">
              Configure warehouses &amp; default hubs
            </div>
          </div>
          <ArrowRight size={16} className="merchant-quick-card__arrow" aria-hidden="true" />
        </Link>
      </section>

      {/* 5. Recent Merchant Shipments Table */}
      <section className="merchant-surface-card" aria-label="Recent merchant shipments">
        <div className="merchant-table-card__header">
          <div>
            <h2 className="merchant-table-card__title">
              <Clock size={18} color="#2563eb" aria-hidden="true" />
              <span>Shipment Management Overview</span>
            </h2>
            <p className="merchant-table-card__subtitle">
              Real-time feed of your merchant orders from the SwiftDrop Order Service
            </p>
          </div>

          <div className="merchant-table-card__controls">
            <div className="merchant-search-box">
              <Search size={16} className="merchant-search-box__icon" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tracking #, recipient, city…"
                aria-label="Search merchant shipments"
                className="merchant-search-box__input"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="merchant-dash-search-clear"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter shipments by status"
              className="merchant-filter-select"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending / Active</option>
              <option value="COMPLETED">Completed (Delivered)</option>
              <option value="EXCEPTIONS">Exceptions / RTS</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="merchant-orders-reset-btn"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {ordersError ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
              <AlertTriangle size={24} aria-hidden="true" />
            </div>
            <h3 className="merchant-state-panel__title">Order Service Unavailable</h3>
            <p className="merchant-state-panel__desc">
              {(ordersErrorObj as Error)?.message ||
                'Could not fetch merchant orders from the backend Order Service.'}
            </p>
            <button type="button" onClick={() => refetchOrders()} className="merchant-secondary-btn">
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : ordersLoading ? (
          <div className="merchant-state-panel">
            <Loader2
              size={30}
              color="#2563eb"
              className="dispatcher-overview__refresh-icon--spinning"
              aria-hidden="true"
            />
            <h3 className="merchant-state-panel__title">Loading merchant shipments…</h3>
            <p className="merchant-state-panel__desc">
              Synchronizing your latest merchant orders from the Order Service.
            </p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <Package size={26} aria-hidden="true" />
            </div>
            <h3 className="merchant-state-panel__title">
              {orders.length === 0 ? 'No shipments found' : 'No matching shipments'}
            </h3>
            <p className="merchant-state-panel__desc">
              {orders.length === 0
                ? 'You have not created any merchant delivery orders yet. Click "Create New Order" to dispatch your first parcel.'
                : 'No shipments match your current search or status filter.'}
            </p>
            {orders.length === 0 ? (
              <Link href="/merchant/orders/create" className="merchant-primary-btn">
                <PlusCircle size={16} aria-hidden="true" />
                <span>Create First Shipment</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="merchant-secondary-btn"
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="merchant-table-wrap">
            <table className="merchant-table">
              <thead>
                <tr>
                  <th>Tracking #</th>
                  <th>Recipient &amp; Destination</th>
                  <th>Parcel</th>
                  <th>Charge</th>
                  <th>Status</th>
                  <th className="merchant-table__actions-head">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.slice(0, 15).map((order) => {
                  const isCod = (order.paymentMethod || '').toUpperCase() === 'COD';
                  return (
                    <tr key={order.id}>
                      <td>
                        <Link
                          href={`/merchant/orders/${order.id}`}
                          className="merchant-orders-tracking-link"
                        >
                          {order.trackingNumber}
                        </Link>
                        <div className="merchant-table__secondary">
                          {formatDate(order.createdAt)}
                        </div>
                      </td>
                      <td>
                        <div className="merchant-table__primary">
                          {order.dropoffContactName || 'Recipient'}
                        </div>
                        <div className="merchant-table__secondary">
                          {order.dropoffCity || order.dropoffAddress || '—'}
                        </div>
                      </td>
                      <td>
                        <div className="merchant-table__primary">
                          {order.parcelDescription || order.parcelSize || 'Parcel'}
                        </div>
                        <div className="merchant-table__secondary">
                          {order.weightKg ?? 0} kg &bull; {formatPickupMethod(order.pickupMethod)}
                        </div>
                      </td>
                      <td>
                        <div className="merchant-table__charge">
                          {order.currency || 'LKR'}{' '}
                          {Number(order.deliveryFee ?? 0).toLocaleString()}
                        </div>
                        <span
                          className={`merchant-orders-mini-pill ${
                            isCod
                              ? 'merchant-orders-mini-pill--cod'
                              : 'merchant-orders-mini-pill--prepaid'
                          }`}
                        >
                          {isCod ? 'COD' : 'Prepaid'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`merchant-status-badge ${getStatusBadgeModifier(order.status)}`}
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
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </Link>
                          <Link
                            href={`/merchant/orders/${order.id}`}
                            className="merchant-action-chip"
                          >
                            <span>Details</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredOrders.length > 15 && (
              <div className="merchant-dash-table-footer">
                <span>
                  Showing latest 15 of{' '}
                  <strong className="text-slate-900">{filteredOrders.length}</strong> matching
                  shipments
                </span>
                <Link href="/merchant/orders" className="merchant-dash-table-footer__link">
                  <span>View all in Shipment Ledger</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
