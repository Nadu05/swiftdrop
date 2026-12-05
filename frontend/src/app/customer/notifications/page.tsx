'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  Settings,
  Truck,
  UserCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { notificationsApi, type NotificationItemDto } from '@/api/services/notifications.api';

/**
 * Customer Notifications page
 * Route: /customer/notifications
 *
 * Lists the signed-in customer's notifications (GET /api/v1/notifications/me) with
 * search and filter tabs (same style as My Bookings). Layout follows the Dispatcher
 * Notifications page; fonts and type sizes follow the Head Office pages.
 */

// Notifications shown per page.
const PAGE_SIZE = 5;
type CategoryKey = 'all' | 'delivery' | 'courier' | 'booking' | 'exceptions' | 'system';

// Filter tabs, in the same capsule style as the My Bookings status tabs.
const NOTIFICATION_TABS = [
  { key: 'ALL', label: 'ALL' },
  { key: 'UNREAD', label: 'UNREAD' },
  { key: 'READ', label: 'READ' },
  { key: 'DELIVERY', label: 'DELIVERY' },
  { key: 'COURIER', label: 'COURIER' },
  { key: 'BOOKING', label: 'BOOKING' },
  { key: 'ALERTS', label: 'ALERTS' },
  { key: 'ACCOUNT', label: 'ACCOUNT' },
] as const;
type NotificationTab = (typeof NOTIFICATION_TABS)[number]['key'];

const TAB_CATEGORY: Partial<Record<NotificationTab, Exclude<CategoryKey, 'all'>>> = {
  DELIVERY: 'delivery',
  COURIER: 'courier',
  BOOKING: 'booking',
  ALERTS: 'exceptions',
  ACCOUNT: 'system',
};

const CATEGORY_LABELS: Record<Exclude<CategoryKey, 'all'>, string> = {
  delivery: 'Delivery Updates',
  courier: 'Courier Updates',
  booking: 'Booking & Payments',
  exceptions: 'Exceptions & Alerts',
  system: 'Account & System',
};

const CATEGORY_ICONS: Record<Exclude<CategoryKey, 'all'>, LucideIcon> = {
  delivery: Truck,
  courier: UserCheck,
  booking: CreditCard,
  exceptions: AlertTriangle,
  system: Settings,
};

function categoryOf(item: NotificationItemDto): Exclude<CategoryKey, 'all'> {
  const type = (item.notificationType || item.eventType || '').toUpperCase();
  if (['COURIER_ASSIGNED', 'PICKUP_ASSIGNED', 'COURIER_REASSIGNED'].includes(type)) return 'courier';
  if (type.startsWith('ORDER_') || type.includes('PAYMENT')) return 'booking';
  if (type === 'DELIVERY_FAILED' || type.startsWith('RTS_')) return 'exceptions';
  if (
    [
      'PICKUP_TASK_CREATED',
      'PARCEL_PICKED_UP',
      'PARCEL_RECEIVED_AT_BRANCH',
      'IN_TRANSIT_UPDATE',
      'ARRIVED_DESTINATION_BRANCH',
      'OUT_FOR_DELIVERY',
      'DELIVERY_COMPLETED',
    ].includes(type)
  ) {
    return 'delivery';
  }
  return 'system';
}

function itemIcon(item: NotificationItemDto): LucideIcon {
  if ((item.notificationType || '').toUpperCase() === 'DELIVERY_COMPLETED') return PackageCheck;
  return CATEGORY_ICONS[categoryOf(item)];
}

function itemAction(item: NotificationItemDto): { label: string; href: string } | null {
  if (categoryOf(item) === 'booking') {
    return { label: 'View Booking', href: item.orderId ? `/bookings/${encodeURIComponent(item.orderId)}` : '/bookings' };
  }
  if (item.trackingNumber) {
    return { label: 'Track Parcel', href: `/tracking?trackingNumber=${encodeURIComponent(item.trackingNumber)}` };
  }
  return null;
}

// The Notification Service stores UTC LocalDateTime values and sends them without an offset.
function parseServerTime(value: string): Date {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

function formatDateTime(value: string): string {
  const date = parseServerTime(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelative(value: string): string {
  const time = parseServerTime(value).getTime();
  if (Number.isNaN(time)) return '';
  const minutes = Math.max(0, Math.round((Date.now() - time) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDateTime(value);
}

export default function CustomerNotificationsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [activeTab, setActiveTab] = useState<NotificationTab>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  // Records whose details are expanded; collapsed records show only their heading.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const toggleExpanded = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Same query key as the top bar bell and the sidebar badge, so all three stay in step.
  const {
    data: notifications = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<NotificationItemDto[]>({
    queryKey: ['notifications', 'me', user?.userId],
    queryFn: () => notificationsApi.getMyNotifications(),
    enabled: !!user?.userId,
    staleTime: 45_000,
    retry: false,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications', 'me'] });

  const markReadMutation = useMutation({
    mutationFn: (item: NotificationItemDto) => notificationsApi.markAsRead(item.notificationCode || item.id),
    onSettled: invalidate,
  });

  const markAllMutation = useMutation({
    mutationFn: (items: NotificationItemDto[]) =>
      Promise.allSettled(items.map((n) => notificationsApi.markAsRead(n.notificationCode || n.id))),
    onSettled: invalidate,
  });

  const sorted = useMemo(
    () =>
      [...notifications].sort(
        (a, b) => parseServerTime(b.createdAt).getTime() - parseServerTime(a.createdAt).getTime()
      ),
    [notifications]
  );

  const unread = sorted.filter((n) => !n.readAt);

  const term = search.trim().toLowerCase();
  const visible = sorted.filter((n) => {
    if (activeTab === 'UNREAD' && n.readAt) return false;
    if (activeTab === 'READ' && !n.readAt) return false;
    const tabCategory = TAB_CATEGORY[activeTab];
    if (tabCategory && categoryOf(n) !== tabCategory) return false;
    if (!term) return true;
    return [n.title, n.message, n.trackingNumber]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(term));
  });

  // Pagination (client-side). Clamp the page when the list shrinks, e.g. after marking read on the Unread tab.
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visible.slice(pageStart, pageStart + PAGE_SIZE);

  const pendingId = markReadMutation.isPending ? markReadMutation.variables?.id : undefined;
  const isLoadingList = isLoading || (!user?.userId && notifications.length === 0);

  return (
    <div className="cn-page">
      <div className="cn-wrapper">
        {/* PAGE HEADER */}
        <div className="cn-header">
          <div className="cn-header__titles">
            <h1 className="cn-header__title">Notifications</h1>
            <p className="cn-header__subtitle">
              Stay updated on your bookings, pickups, couriers, and deliveries.
            </p>
          </div>
          <div className="cn-header__actions">
            <button
              type="button"
              className="cn-btn cn-btn--secondary"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw size={15} className={isFetching ? 'cn-spin' : undefined} />
              Refresh
            </button>
            <button
              type="button"
              className="cn-btn cn-btn--primary"
              onClick={() => markAllMutation.mutate(unread)}
              disabled={unread.length === 0 || markAllMutation.isPending}
            >
              {markAllMutation.isPending ? <Loader2 size={15} className="cn-spin" /> : <CheckCheck size={15} />}
              Mark All as Read
            </button>
          </div>
        </div>

        {/* FILTERS */}
        {/* Same search bar and filter tabs as the My Bookings page */}
        <div className="cn-tabs-section">
          <div className="cn-search-bar">
            <Search size={17} color="#64748b" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search notifications..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="cn-search-input"
              aria-label="Search notifications"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="cn-clear-btn"
              >
                Clear
              </button>
            )}
          </div>
          <div className="cn-tabs-capsule" role="tablist" aria-label="Notifications filter">
            {NOTIFICATION_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  setPage(1);
                }}
                className={`cn-tab${activeTab === tab.key ? ' active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* LIST */}
        <div className="cn-card cn-list-card">
          {isLoadingList ? (
            <div className="cust-state-box" role="status">
              <div className="cust-state-box__icon">
                <Loader2 size={20} className="cn-spin" />
              </div>
              <h3 className="cust-state-box__title">Loading your notifications...</h3>
              <p className="cust-state-box__desc">Fetching your latest updates from the SwiftDrop Notification Service.</p>
            </div>
          ) : isError ? (
            <div className="cust-state-box cust-state-box--error" role="alert">
              <div className="cust-state-box__icon cust-state-box__icon--error">
                <AlertCircle size={20} />
              </div>
              <h3 className="cust-state-box__title">Unable to load your notifications</h3>
              <p className="cust-state-box__desc">
                {error instanceof Error ? error.message : 'The Notification Service is currently unavailable.'}
              </p>
              <div className="cust-state-box__actions">
                <button type="button" onClick={() => refetch()} className="cust-state-box__btn">
                  <RefreshCw size={15} /> Try Again
                </button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <div className="cust-state-box" role="status">
              <div className="cust-state-box__icon">
                <Bell size={20} />
              </div>
              <h3 className="cust-state-box__title">
                {sorted.length === 0 ? 'No notifications yet' : 'No notifications match your filters'}
              </h3>
              <p className="cust-state-box__desc">
                {sorted.length === 0
                  ? 'Updates about your bookings, pickups and deliveries will appear here.'
                  : 'Try another status, category or search term.'}
              </p>
            </div>
          ) : (
            <>
            <ul className="cn-list">
              {pageItems.map((item) => {
                const isUnread = !item.readAt;
                const Icon = itemIcon(item);
                const action = itemAction(item);
                const cat = categoryOf(item);
                const isCompleted = (item.notificationType || '').toUpperCase() === 'DELIVERY_COMPLETED';
                const itemKey = String(item.id ?? item.notificationCode);
                const isExpanded = expanded.has(itemKey);
                const detailsId = `cn-details-${itemKey}`;
                return (
                  <li
                    key={itemKey}
                    className={`cn-item${isUnread ? ' cn-item--unread' : ''}${isExpanded ? '' : ' cn-item--collapsed'}`}
                  >
                    <div className="cn-item__icon" aria-hidden="true">
                      <Icon size={18} />
                    </div>

                    <div className="cn-item__body">
                      <div className="cn-item__head">
                        <h3 className="cn-item__title">
                          {isUnread && <span className="cn-item__dot" aria-label="Unread" />}
                          {item.title}
                        </h3>
                        <div className="cn-item__head-right">
                          <span className="cn-item__time" title={formatDateTime(item.createdAt)}>
                            <Clock size={12} aria-hidden="true" />
                            {formatRelative(item.createdAt)}
                          </span>
                          <button
                            type="button"
                            className={`cn-expand${isExpanded ? ' cn-expand--open' : ''}`}
                            onClick={() => toggleExpanded(itemKey)}
                            aria-expanded={isExpanded}
                            aria-controls={detailsId}
                            aria-label={isExpanded ? 'Hide notification details' : 'Show notification details'}
                            title={isExpanded ? 'Hide details' : 'Show details'}
                          >
                            <ChevronDown size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Collapsed: the category and tracking badges and the date/time stay visible */}
                      {!isExpanded && (
                        <div className="cn-item__meta">
                          <span className={`cn-tag${isCompleted ? ' cn-tag--done' : ''}`}>{CATEGORY_LABELS[cat]}</span>
                          {item.trackingNumber && (
                            <span className="cn-tracking">{item.trackingNumber}</span>
                          )}
                          <span className="cn-date">{formatDateTime(item.createdAt)}</span>
                        </div>
                      )}

                      {isExpanded && (
                      <div className="cn-item__details" id={detailsId}>
                      <p className="cn-item__message">{item.message}</p>

                      <div className="cn-item__foot">
                        <div className="cn-item__meta">
                          <span className={`cn-tag${isCompleted ? ' cn-tag--done' : ''}`}>{CATEGORY_LABELS[cat]}</span>
                          {item.trackingNumber && (
                            <span className="cn-tracking">{item.trackingNumber}</span>
                          )}
                          <span className="cn-date">{formatDateTime(item.createdAt)}</span>
                        </div>

                        <div className="cn-item__actions">
                          {action && (
                            <Link href={action.href} className="cn-action">
                              {action.label}
                              <ArrowUpRight size={13} aria-hidden="true" />
                            </Link>
                          )}
                          {isUnread ? (
                            <button
                              type="button"
                              className="cn-action cn-action--mark"
                              onClick={() => markReadMutation.mutate(item)}
                              disabled={pendingId === item.id || markAllMutation.isPending}
                            >
                              {pendingId === item.id ? (
                                <Loader2 size={13} className="cn-spin" />
                              ) : (
                                <Check size={13} />
                              )}
                              Mark as Read
                            </button>
                          ) : (
                            <span className="cn-read-label">Read</span>
                          )}
                        </div>
                      </div>
                      </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Same pagination as the My Bookings list (DeliveriesTable) */}
            <div className="cust-pagination">
              <div className="cust-pagination-info">
                Showing <strong>{pageStart + 1}</strong> to{' '}
                <strong>{pageStart + pageItems.length}</strong> of <strong>{visible.length}</strong> notifications
              </div>
              <div className="cust-pagination-controls">
                <button
                  type="button"
                  className="cust-pagination-btn"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  aria-label="Go to previous page"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <span className="cust-pagination-current">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="cust-pagination-btn"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  aria-label="Go to next page"
                >
                  <span>Next</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            </>
          )}
        </div>
      </div>

      <style jsx global>{`
        /* Head Office (organization) font and type scale */
        .cn-page {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f4f7fb;
          padding: 1.75rem 2rem 3rem;
          box-sizing: border-box;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }

        .cn-page button,
        .cn-page input {
          font-family: inherit;
        }

        .cn-wrapper {
          max-width: 1180px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }

        /* Header */
        .cn-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .cn-header__titles {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .cn-header__title {
          margin: 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }

        .cn-header__subtitle {
          margin: 0;
          font-size: 0.875rem;
          color: #64748b;
        }

        .cn-header__actions {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .cn-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.55rem 1rem;
          border-radius: 10px;
          font-size: 0.8125rem;
          font-weight: 600;
          border: 1px solid transparent;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.15s ease;
        }

        .cn-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .cn-btn--secondary {
          background: #ffffff;
          border-color: #e0e5ed;
          color: #334155;
        }

        .cn-btn--secondary:hover:not(:disabled) {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #1a263b;
        }

        .cn-btn--primary {
          background: #2963f0;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.22);
        }

        .cn-btn--primary:hover:not(:disabled) {
          background: #1d4ed8;
        }

        /* Cards */
        .cn-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }

        /* Search bar and filter tabs: same values as the My Bookings page */
        .cn-tabs-section {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .cn-search-bar {
          flex: 1 1 260px;
          min-width: 0;
          padding: 0.6rem 1rem;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }

        .cn-search-input {
          flex: 1;
          border: none;
          outline: none;
          font-family: inherit;
          font-size: 0.8125rem;
          color: #0f172a;
          background: transparent;
        }

        .cn-clear-btn {
          background: #f1f5f9;
          border: none;
          color: #64748b;
          font-size: 0.75rem;
          padding: 0.25rem 0.6rem;
          border-radius: 4px;
          cursor: pointer;
        }

        .cn-tabs-capsule {
          display: inline-flex;
          flex-wrap: wrap;
          max-width: 100%;
          align-items: center;
          background: #e2e8f0;
          padding: 4px;
          border-radius: 12px;
          gap: 2px;
        }

        .cn-tab {
          border: none;
          background: transparent;
          color: #64748b;
          font-family: inherit;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 0.55rem 1rem;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .cn-tab.active {
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        }

        /* List: same card, row, badge and chip styles as the My Bookings list (DeliveriesTable) */
        .cn-list-card {
          padding: 1.5rem;
        }

        .cn-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .cn-item {
          display: flex;
          align-items: flex-start;
          gap: 0.85rem;
          padding: 0.95rem 1.15rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          transition: border-color 0.15s, background 0.15s;
        }

        .cn-item:hover {
          border-color: #cbd5e1;
          background: #ffffff;
        }

        /* Unread: stronger blue tint and a blue line down the left edge */
        .cn-item--unread {
          background: #e6efff;
          border-color: #bfdbfe;
          border-left: 4px solid #2963f0;
        }

        .cn-item--unread:hover {
          background: #dce8ff;
          border-color: #93c5fd;
          border-left-color: #2963f0;
        }

        .cn-item__icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: #eff6ff;
          color: #2563eb;
          flex-shrink: 0;
        }

        .cn-item__body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .cn-item__head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
        }

        .cn-item__title {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          margin: 0;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #1a263b;
        }

        .cn-item--unread .cn-item__title {
          font-weight: 700;
        }

        .cn-item__dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #2963f0;
          flex-shrink: 0;
        }

        .cn-item--collapsed {
          align-items: center;
        }

        .cn-item--collapsed .cn-item__head {
          align-items: center;
        }

        .cn-item__head-right {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-shrink: 0;
        }

        /* Drop-down toggle: same look as the booking action chips */
        .cn-expand {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          cursor: pointer;
          transition: all 0.15s;
        }

        .cn-expand:hover {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .cn-expand svg {
          transition: transform 0.2s ease;
        }

        .cn-expand--open {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .cn-expand--open svg {
          transform: rotate(180deg);
        }

        .cn-item__details {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .cn-item__time {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.6875rem;
          color: #64748b;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .cn-item__message {
          margin: 0;
          font-size: 0.8125rem;
          color: #334155;
          line-height: 1.5;
        }

        .cn-item__foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 0.2rem;
        }

        .cn-item__meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        /* Category badge: My Bookings status badge */
        .cn-tag {
          display: inline-block;
          width: fit-content;
          padding: 2px 8px;
          border-radius: 9999px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 0.7rem;
          font-weight: 700;
        }

        .cn-tag--done {
          background: #ecfdf5;
          color: #15803d;
        }

        /* Tracking badge: My Bookings tracking-code font in a pill */
        .cn-tracking {
          display: inline-block;
          width: fit-content;
          padding: 2px 8px;
          border-radius: 9999px;
          background: #f1f5f9;
          color: #1a263b;
          font-family: 'JetBrains Mono', monospace;
          font-size: 0.7rem;
          font-weight: 700;
        }

        .cn-date {
          font-size: 0.6875rem;
          color: #64748b;
        }

        .cn-item__actions {
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        /* Action buttons: My Bookings action chips */
        .cn-action {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.35rem 0.65rem;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          font-size: 0.75rem;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.15s;
        }

        .cn-action:hover:not(:disabled) {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .cn-action--mark:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .cn-read-label {
          padding: 0 0.4rem;
          font-size: 0.6875rem;
          font-weight: 600;
          color: #64748b;
        }

        /* Pagination: same rules as the My Bookings list (DeliveriesTable) */
        .cust-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          padding-top: 1rem;
          border-top: 1px solid #f1f5f9;
          font-size: 0.8125rem;
          color: #64748b;
        }
        .cust-pagination-info strong {
          color: #0f172a;
        }
        .cust-pagination-controls {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }
        .cust-pagination-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.35rem 0.7rem;
          background: #ffffff;
          border: 1px solid #e6ebf2;
          border-radius: 6px;
          color: #334155;
          font-size: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .cust-pagination-btn:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #cbd5e1;
          color: #0f172a;
        }
        .cust-pagination-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
        .cust-pagination-current {
          font-weight: 600;
          color: #1e293b;
          font-size: 0.78rem;
        }

        /* Same gap above the pagination as the My Bookings card */
        .cn-list-card .cust-pagination {
          margin-top: 1.15rem;
        }

        .cn-spin {
          animation: cn-spin 0.8s linear infinite;
        }

        @keyframes cn-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .cn-btn:focus-visible,
        .cn-tab:focus-visible,
        .cn-action:focus-visible,
        .cn-expand:focus-visible,
        .cn-clear-btn:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(41, 99, 240, 0.3);
        }

        @media (max-width: 992px) {
          .cn-page {
            padding: 1.25rem 1.5rem 2.5rem;
          }
        }

        @media (max-width: 640px) {
          .cn-page {
            padding: 1rem 1rem 2rem;
          }

          .cn-item__head {
            flex-direction: column;
            gap: 0.25rem;
          }
        }
      `}</style>
    </div>
  );
}
