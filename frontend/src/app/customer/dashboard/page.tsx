'use client';

import { useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  PlusCircle,
  Clock,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MapPin,
  Search,
  Calendar,
  Mail,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getCustomerOrders } from '@/api/services/orders.api';
import { getCurrentUserProfile } from '@/api/services/auth.api';
import type { DeliveryOrder } from '@/types/order.types';
import DeliveriesTable from '@/components/customer/DeliveriesTable';
import type { UserProfile, CustomerDeliveryStats } from '@/types/auth.types';

const ACTIVE_ORDER_STATUSES = new Set([
  'CREATED',
  'CONFIRMED',
  'PICKUP_ASSIGNED',
  'PICKED_UP',
  'PICKED UP',
  'AT_ORIGIN_BRANCH',
  'IN_TRANSIT',
  'IN TRANSIT',
  'AT_DESTINATION_BRANCH',
  'OUT_FOR_DELIVERY',
  'OUT FOR DELIVERY',
  'DELIVERY_FAILED',
  'PENDING_DISPATCHER_DECISION',
]);

/** Status filter options (same list as the Head Office orders table). */
const ORDER_STATUS_OPTIONS = [
  'ALL',
  'CREATED',
  'CONFIRMED',
  'PENDING_ASSIGNMENT',
  'ASSIGNED',
  'PICKED_UP',
  'AT_ORIGIN_BRANCH',
  'IN_TRANSIT',
  'AT_DESTINATION_BRANCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'CANCELLED',
] as const;

type DateFilterPreset = 'ALL' | 'TODAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'CUSTOM';

/** 'OUT_FOR_DELIVERY' -> 'Out for delivery' */
function formatStatusOption(status: string): string {
  const text = status.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const EXCEPTION_ORDER_STATUSES = new Set([
  'FAILED',
  'CANCELLED',
  'DELIVERY_FAILED',
  'PENDING_DISPATCHER_DECISION',
  'RETURN_TO_SENDER',
  'RETURNED_TO_SENDER',
]);

export default function CustomerDashboardPage() {

  // Recent Deliveries search & filters (same controls as the Head Office orders table)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  const user = useAuthStore((s) => s.user);

  const profileQuery = useQuery<UserProfile, Error>({
    queryKey: ['current-user-profile'],
    queryFn: getCurrentUserProfile,
    retry: false,
  });

  const ordersQuery = useQuery<DeliveryOrder[], Error>({
    queryKey: ['customer-orders'],
    queryFn: () => getCustomerOrders(),
    retry: false,
  });

  const profile = profileQuery.data ?? null;
  const orders = Array.isArray(ordersQuery.data) ? ordersQuery.data : [];
  const isLoading = profileQuery.isLoading && !profileQuery.data && !user;
  const error = !user && !profile && profileQuery.error ? profileQuery.error.message : null;

  const loadDashboardData = useCallback(() => {
    void profileQuery.refetch();
    void ordersQuery.refetch();
  }, [profileQuery, ordersQuery]);

  // Compute delivery statistics dynamically from real backend order records
  const stats: CustomerDeliveryStats = {
    total: orders.length,
    active: orders.filter((o) => {
      const s = (o.status || '').toUpperCase();
      return ACTIVE_ORDER_STATUSES.has(s);
    }).length,
    delivered: orders.filter((o) => (o.status || '').toUpperCase() === 'DELIVERED').length,
    failed: orders.filter((o) => {
      const s = (o.status || '').toUpperCase();
      return EXCEPTION_ORDER_STATUSES.has(s);
    }).length,
  };

  // Recent deliveries, narrowed by the search box and filters
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    const list = Array.isArray(ordersQuery.data) ? ordersQuery.data : [];

    return list.filter((order) => {
      if (statusFilter !== 'ALL' && (order.status || '').toUpperCase() !== statusFilter) {
        return false;
      }

      if (datePreset !== 'ALL' && order.createdAt) {
        const created = new Date(order.createdAt);
        if (!Number.isNaN(created.getTime())) {
          const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
          if (datePreset === 'TODAY') {
            const sameDay =
              created.getFullYear() === now.getFullYear() &&
              created.getMonth() === now.getMonth() &&
              created.getDate() === now.getDate();
            if (!sameDay) return false;
          } else if (datePreset === 'LAST_7_DAYS') {
            if (diffDays > 7) return false;
          } else if (datePreset === 'LAST_30_DAYS') {
            if (diffDays > 30) return false;
          } else if (datePreset === 'CUSTOM') {
            if (customStartDate && created < new Date(`${customStartDate}T00:00:00`)) return false;
            if (customEndDate && created > new Date(`${customEndDate}T23:59:59`)) return false;
          }
        }
      }

      if (q.length > 0) {
        return [
          order.trackingNumber,
          String(order.id),
          order.dropoffContactName,
          order.pickupAddress,
          order.dropoffAddress,
          order.parcelDescription,
          order.originBranchName,
          order.destinationBranchName,
        ].some((value) => (value || '').toLowerCase().includes(q));
      }

      return true;
    });
  }, [ordersQuery.data, searchQuery, statusFilter, datePreset, customStartDate, customEndDate]);

  const hasActiveFilters =
    searchQuery !== '' || statusFilter !== 'ALL' || datePreset !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setDatePreset('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  // User display metadata formatted exactly matching reference target
  const rawName = user?.fullName || profile?.name || 'Nimal Perera';
  const displayName = rawName.replace(/\s*\(Customer\)\s*$/i, '');
  const email = user?.email || profile?.email || 'customer@swiftdrop.lk';
  const address = profile?.address || 'Colombo, Sri Lanka';

  // User initials for avatar
  const getInitials = (name?: string) => {
    if (!name) return 'NP';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="sd-fullpage-root">
      {/* ---------------- MAIN BODY CANVAS (LIGHT THEME MATCHING SCREENSHOT) ---------------- */}
      <main className="sd-fullpage-body">
        <div className="sd-content-wrapper">
          {/* LOADING STATE */}
          {isLoading && (
            <div className="sd-card sd-loading-state">
              <Loader2 size={36} color="#2563eb" className="animate-spin" />
              <div className="sd-loading-title">Loading your customer dashboard...</div>
              <p className="sd-loading-sub">Synchronizing account profile and order records from Order Service</p>
            </div>
          )}

          {/* ERROR STATE */}
          {!isLoading && error && (
            <div className="sd-card sd-error-state">
              <AlertCircle size={28} color="#dc2626" />
              <div>
                <div className="sd-error-title">Unable to Load Dashboard Data</div>
                <div className="sd-error-sub">{error}</div>
              </div>
              <button type="button" onClick={loadDashboardData} className="sd-btn-danger">
                Try Again
              </button>
            </div>
          )}

          {/* ---------------- MAIN DASHBOARD CONTENT ---------------- */}
          {!isLoading && !error && (
            <div className="sd-dashboard-layout">
              {/* CUSTOMER HERO CARD MATCHING SCREENSHOT */}
              <div className="sd-card sd-hero-card">
                <div className="sd-hero-left">
                  <div className="sd-avatar-circle">
                    {getInitials(user?.fullName || profile?.name)}
                  </div>
                  <div>
                    <h2 className="sd-hero-name">Welcome back, {displayName}</h2>
                    <div className="sd-badge-row">
                      <span className="sd-badge-verified">VERIFIED CUSTOMER</span>
                      <span className="sd-badge-role">ACTIVE ACCOUNT</span>
                    </div>
                    <div className="sd-hero-meta">
                      <Mail size={13} color="#94a3b8" />
                      <span>{email}</span>
                      <span className="sd-dot">·</span>
                      <MapPin size={13} color="#94a3b8" />
                      <span>{address}</span>
                    </div>
                  </div>
                </div>

                <Link href="/book" className="cust-state-box__btn">
                  <PlusCircle size={16} /> Create Delivery
                </Link>
              </div>

              {/* DELIVERY SUMMARY METRICS (Head Office summary card style) */}
              <section className="org-summary-grid cust-summary-grid" aria-label="Delivery summary metrics">
                <article className="org-summary-card">
                  <div className="org-summary-card__top">
                    <div className="org-summary-card__info">
                      <span className="org-summary-card__title">Total Bookings</span>
                      <span className="org-summary-card__value">{stats.total}</span>
                    </div>
                    <div className="org-summary-card__icon org-summary-card__icon--blue" aria-hidden="true">
                      <Package size={20} />
                    </div>
                  </div>
                  <div className="org-summary-card__bottom">
                    <span className="org-summary-card__desc">All recorded parcels</span>
                  </div>
                </article>

                <article className="org-summary-card">
                  <div className="org-summary-card__top">
                    <div className="org-summary-card__info">
                      <span className="org-summary-card__title">Active Shipments</span>
                      <span className="org-summary-card__value">{stats.active}</span>
                    </div>
                    <div className="org-summary-card__icon org-summary-card__icon--indigo" aria-hidden="true">
                      <Truck size={20} />
                    </div>
                  </div>
                  <div className="org-summary-card__bottom">
                    <span className="org-summary-card__desc">In transit or pickup</span>
                  </div>
                </article>

                <article className="org-summary-card">
                  <div className="org-summary-card__top">
                    <div className="org-summary-card__info">
                      <span className="org-summary-card__title">Delivered</span>
                      <span className="org-summary-card__value">{stats.delivered}</span>
                    </div>
                    <div className="org-summary-card__icon org-summary-card__icon--green" aria-hidden="true">
                      <CheckCircle2 size={20} />
                    </div>
                  </div>
                  <div className="org-summary-card__bottom">
                    <span className="org-summary-card__desc">Handed over to recipient</span>
                  </div>
                </article>

                <article className="org-summary-card">
                  <div className="org-summary-card__top">
                    <div className="org-summary-card__info">
                      <span className="org-summary-card__title">Action Required</span>
                      <span className="org-summary-card__value">{stats.failed}</span>
                    </div>
                    <div className="org-summary-card__icon org-summary-card__icon--slate" aria-hidden="true">
                      <AlertCircle size={20} />
                    </div>
                  </div>
                  <div className="org-summary-card__bottom">
                    <span className="org-summary-card__desc">Returned or cancelled</span>
                  </div>
                </article>
              </section>

              {/* RECENT DELIVERIES (same table as My Bookings, Head Office search & filters) */}
              <DeliveriesTable
                key={`${searchQuery}|${statusFilter}|${datePreset}|${customStartDate}|${customEndDate}`}
                orders={filteredOrders}
                pageSize={4}
                emptyIcon={hasActiveFilters ? 'search' : 'list'}
                emptyTitle={hasActiveFilters ? 'No matching bookings' : 'No bookings yet'}
                emptyDescription={
                  hasActiveFilters
                    ? 'Try adjusting your search query or filters.'
                    : "You haven't requested any deliveries yet. Book your first courier shipment today!"
                }
                emptyAction={
                  hasActiveFilters ? undefined : (
                    <Link href="/book" className="cust-state-box__btn">
                      <PlusCircle size={15} /> Create Your First Delivery
                    </Link>
                  )
                }
                header={
                  <>
                    <div className="sd-recent-header">
                      <h3 className="sd-recent-title">
                        <Clock size={18} color="#2563eb" /> Recent Deliveries
                      </h3>

                      {orders.length > 0 && (
                        <Link href="/bookings" className="sd-view-all-btn">
                          View All ({orders.length})
                        </Link>
                      )}
                    </div>

                    {/* Search, Status & Date Filters (Head Office orders table style) */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="relative min-w-[240px] flex-1">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by tracking ID, recipient, pickup, destination, or parcel..."
                            aria-label="Search bookings"
                            className="w-full rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] py-2 pl-9 pr-3 text-xs text-[#111827] placeholder-[#64748B] focus:border-[#1677E8] focus:bg-white focus:outline-none"
                          />
                        </div>

                        <select
                          aria-label="Filter by parcel status"
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1677E8] focus:outline-none"
                        >
                          {ORDER_STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status === 'ALL' ? 'All Parcel Statuses' : formatStatusOption(status)}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by date range"
                          value={datePreset}
                          onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
                          className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#1677E8] focus:outline-none"
                        >
                          <option value="ALL">All Dates</option>
                          <option value="TODAY">Today</option>
                          <option value="LAST_7_DAYS">Last 7 Days</option>
                          <option value="LAST_30_DAYS">Last 30 Days</option>
                          <option value="CUSTOM">Custom Date Range</option>
                        </select>
                      </div>

                      {datePreset === 'CUSTOM' && (
                        <div className="flex flex-wrap items-center gap-3 border-t border-[#E5EAF0] pt-3 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#64748B]">
                            <Calendar className="h-3.5 w-3.5" />
                            Date Range:
                          </span>
                          <input
                            type="date"
                            value={customStartDate}
                            onChange={(e) => setCustomStartDate(e.target.value)}
                            aria-label="Start date"
                            className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-2.5 py-1.5 text-xs text-[#111827]"
                          />
                          <span className="text-[#64748B]">to</span>
                          <input
                            type="date"
                            value={customEndDate}
                            onChange={(e) => setCustomEndDate(e.target.value)}
                            aria-label="End date"
                            className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA] px-2.5 py-1.5 text-xs text-[#111827]"
                          />
                        </div>
                      )}

                      {hasActiveFilters && (
                        <div className="flex items-center justify-end text-xs">
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="font-semibold text-[#1677E8] hover:underline"
                          >
                            Reset all filters
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                }
              />
            </div>
          )}
        </div>
      </main>

      {/* ---------------- STYLES: 100% MATCHING TARGET CUSTOMER DASHBOARD SCREENSHOT ---------------- */}
      <style jsx global>{`
        /* Fullpage Root */
        .sd-fullpage-root {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f1f4f9;
          display: flex;
          flex-direction: column;
          font-family: inherit;
          position: relative;
        }

        /* Main Body Canvas */
        .sd-fullpage-body {
          flex: 1;
          padding: 1.5rem 2rem 3rem 2rem;
          background: #f1f4f9;
          width: 100%;
          box-sizing: border-box;
        }

        .sd-content-wrapper {
          max-width: 1180px;
          margin: 0 auto;
        }

        /* Generic Clean White Card */
        .sd-card {
          background: #ffffff;
          border: 1px solid #e5e9f0;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
        }

        /* Dashboard Layout */
        .sd-dashboard-layout {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        /* Loading & Error States */
        .sd-loading-state {
          padding: 3.5rem 2rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
        }

        .sd-loading-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
        }

        .sd-loading-sub {
          font-size: 0.8rem;
          color: #64748b;
          margin: 0;
        }

        .sd-error-state {
          padding: 1.5rem 2rem;
          background: #fef2f2;
          border-color: #fecdd3;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .sd-error-title {
          font-size: 0.95rem;
          font-weight: 700;
          color: #991b1b;
        }

        .sd-error-sub {
          font-size: 0.825rem;
          color: #b91c1c;
          margin-top: 2px;
        }

        .sd-btn-danger {
          background: #dc2626;
          color: #ffffff;
          border: none;
          padding: 0.5rem 1rem;
          border-radius: 7px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }

        /* Customer Hero Profile Card */
        .sd-hero-card {
          padding: 1.25rem 1.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 1.25rem;
        }

        .sd-hero-left {
          display: flex;
          align-items: center;
          gap: 1.15rem;
        }

        .sd-avatar-circle {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: #dbeafe;
          color: #1d4ed8;
          font-weight: 700;
          font-size: 1.15rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .sd-badge-row {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-top: 0.45rem;
        }

        .sd-badge-verified {
          background: #dcfce7;
          color: #15803d;
          font-size: 0.65rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 2px 7px;
          border-radius: 4px;
        }

        .sd-badge-role {
          background: #e0f2fe;
          color: #0284c7;
          font-size: 0.65rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 2px 7px;
          border-radius: 4px;
        }

        .sd-hero-name {
          font-size: 1.25rem;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: -0.01em;
          margin: 0;
          line-height: 1.25;
        }

        .sd-hero-meta {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.78rem;
          color: #64748b;
          margin-top: 0.35rem;
        }

        .sd-dot {
          color: #cbd5e1;
        }

        /* Recent Deliveries Card */
        .sd-recent-deliveries-card {
          padding: 1.25rem 1.5rem;
        }

        .sd-recent-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .sd-recent-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }

        .sd-recent-subtitle {
          font-size: 0.78rem;
          color: #64748b;
          margin: 2px 0 0 0;
        }

        .sd-view-all-btn {
          font-size: 0.8rem;
          font-weight: 600;
          color: #2563eb;
          text-decoration: none;
          padding: 0.4rem 0.8rem;
          border-radius: 6px;
          background: #eff6ff;
          transition: background 0.15s;
        }

        .sd-view-all-btn:hover {
          background: #dbeafe;
        }

        /* Orders List */
        .sd-orders-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .sd-order-item {
          padding: 0.95rem 1.15rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.75rem;
          transition: border-color 0.15s, background 0.15s;
        }

        .sd-order-item:hover {
          border-color: #cbd5e1;
          background: #ffffff;
        }

        .sd-order-item-left {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }

        .sd-order-item-icon {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: #eff6ff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .sd-order-title-row {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .sd-order-code {
          font-size: 0.88rem;
          font-weight: 700;
          color: #0f172a;
        }

        .sd-order-route {
          font-size: 0.75rem;
          color: #64748b;
          margin-top: 2px;
        }

        .sd-order-item-right {
          display: flex;
          align-items: center;
          gap: 1.25rem;
        }

        .sd-order-fee {
          text-align: right;
        }

        .sd-fee-val {
          font-size: 0.85rem;
          font-weight: 700;
          color: #1e40af;
        }

        .sd-fee-desc {
          font-size: 0.68rem;
          color: #94a3b8;
        }

        .sd-order-actions-row {
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .sd-action-chip {
          font-size: 0.72rem;
          font-weight: 600;
          padding: 0.35rem 0.65rem;
          border-radius: 6px;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          color: #334155;
          text-decoration: none;
          transition: all 0.15s;
        }

        .sd-action-chip:hover {
          background: #eff6ff;
          color: #2563eb;
          border-color: #93c5fd;
        }

        /* Empty State Matching Reference Screenshot */
        .sd-empty-state {
          padding: 2.5rem 1rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .sd-empty-icon-box {
          width: 52px;
          height: 52px;
          border-radius: 12px;
          background: #eff6ff;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 0.75rem;
        }

        .sd-empty-title {
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 0.25rem 0;
        }

        .sd-empty-subtitle {
          font-size: 0.8rem;
          color: #64748b;
          max-width: 420px;
          margin: 0 0 1.15rem 0;
          line-height: 1.4;
        }

        .sd-empty-cta {
          background: #2563eb;
          color: #ffffff;
          text-decoration: none;
          padding: 0.6rem 1.25rem;
          border-radius: 8px;
          font-size: 0.825rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);
          transition: background 0.15s;
        }

        .sd-empty-cta:hover {
          background: #1d4ed8;
        }
      `}</style>
    </div>
  );
}