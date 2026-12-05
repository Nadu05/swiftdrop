'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  Settings,
  Truck,
  UserCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NotificationItemDto } from '@/api/services/notifications.api';
import {
  useDispatcherNotifications,
  useMarkAllDispatcherNotificationsRead,
  useMarkDispatcherNotificationRead,
} from '@/hooks/api/use-dispatcher-notifications';

/**
 * Dispatcher Notifications page
 * Route: /dispatcher/notifications
 *
 * Mirrors the Customer Notifications UI (search bar, capsule filter tabs,
 * expandable notification records, dashed state boxes, and pagination) while
 * keeping Dispatcher hooks, categories, and operational quick links.
 */

const PAGE_SIZE = 5;

type CategoryKey = 'delivery' | 'courier' | 'transfer' | 'exceptions' | 'system';

const NOTIFICATION_TABS = [
  { key: 'ALL', label: 'ALL' },
  { key: 'UNREAD', label: 'UNREAD' },
  { key: 'READ', label: 'READ' },
  { key: 'DELIVERY', label: 'DELIVERY' },
  { key: 'COURIER', label: 'COURIER' },
  { key: 'TRANSFERS', label: 'TRANSFERS' },
  { key: 'ALERTS', label: 'ALERTS' },
  { key: 'SYSTEM', label: 'SYSTEM' },
] as const;

type NotificationTab = (typeof NOTIFICATION_TABS)[number]['key'];

const TAB_CATEGORY: Partial<Record<NotificationTab, CategoryKey>> = {
  DELIVERY: 'delivery',
  COURIER: 'courier',
  TRANSFERS: 'transfer',
  ALERTS: 'exceptions',
  SYSTEM: 'system',
};

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  delivery: 'Delivery Updates',
  courier: 'Courier Updates',
  transfer: 'Inter-Branch Transfers',
  exceptions: 'Exceptions & Alerts',
  system: 'System',
};

const CATEGORY_ICONS: Record<CategoryKey, LucideIcon> = {
  delivery: Truck,
  courier: UserCheck,
  transfer: ArrowLeftRight,
  exceptions: AlertTriangle,
  system: Settings,
};

function classifyNotification(item: NotificationItemDto): CategoryKey {
  const combined = `${item.eventType || ''} ${item.notificationType || ''}`.toUpperCase();

  if (
    combined.includes('EXCEPTION') ||
    combined.includes('DISCREPANCY') ||
    combined.includes('ESCALAT') ||
    combined.includes('FAILED') ||
    combined.includes('RETURN') ||
    combined.includes('RTS_')
  ) {
    return 'exceptions';
  }
  if (combined.includes('TRANSFER') || combined.includes('MANIFEST')) {
    return 'transfer';
  }
  if (
    combined.includes('COURIER') ||
    combined.includes('PICKUP_ASSIGNED') ||
    combined.includes('REASSIGN')
  ) {
    return 'courier';
  }
  if (
    combined.includes('DELIVER') ||
    combined.includes('OUT_FOR_DELIVERY') ||
    combined.includes('DISPATCH_ALERT') ||
    combined.includes('PICKUP_TASK') ||
    combined.includes('PARCEL_') ||
    combined.includes('IN_TRANSIT') ||
    combined.includes('ARRIVED_DESTINATION') ||
    combined.includes('ORDER_')
  ) {
    return 'delivery';
  }
  return 'system';
}

function itemIcon(item: NotificationItemDto): LucideIcon {
  const type = (item.notificationType || item.eventType || '').toUpperCase();
  if (type === 'DELIVERY_COMPLETED') return PackageCheck;
  return CATEGORY_ICONS[classifyNotification(item)];
}

function getRelatedAction(
  item: NotificationItemDto,
  category: CategoryKey
): { label: string; href: string } | null {
  const combined = `${item.eventType || ''} ${item.notificationType || ''}`.toUpperCase();

  if (category === 'exceptions') {
    return { href: '/dispatcher/delivery-history', label: 'Review Exception' };
  }
  if (category === 'transfer') {
    return { href: '/dispatcher/transfers', label: 'View Transfers' };
  }
  if (category === 'courier') {
    if (combined.includes('PICKUP')) {
      return { href: '/dispatcher/deliveries', label: 'View Pickup Queue' };
    }
    return { href: '/dispatcher/assignments', label: 'View Assignments' };
  }
  if (category === 'delivery') {
    if (combined.includes('COMPLETED') || combined.includes('DELIVERED')) {
      return { href: '/dispatcher/delivery-history', label: 'View History' };
    }
    if (combined.includes('OUT_FOR_DELIVERY')) {
      return { href: '/dispatcher/active-deliveries', label: 'Track Active' };
    }
    return { href: '/dispatcher/deliveries', label: 'View Queue' };
  }
  return null;
}

// The Notification Service stores UTC LocalDateTime values and sends them without an offset.
function parseServerTime(value?: string | null): Date {
  if (!value) return new Date(NaN);
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

function formatDateTime(value?: string | null): string {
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

function formatRelative(value?: string | null): string {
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

export default function DispatcherNotificationsPage() {
  const {
    notifications,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useDispatcherNotifications();

  const markReadMutation = useMarkDispatcherNotificationRead();
  const markAllMutation = useMarkAllDispatcherNotificationsRead();

  const [activeTab, setActiveTab] = useState<NotificationTab>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const toggleExpanded = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const sorted = useMemo(
    () =>
      [...notifications].sort(
        (a, b) =>
          (parseServerTime(b.createdAt).getTime() || 0) -
          (parseServerTime(a.createdAt).getTime() || 0)
      ),
    [notifications]
  );

  const unread = useMemo(() => sorted.filter((n) => !n.readAt), [sorted]);

  const term = search.trim().toLowerCase();
  const visible = useMemo(() => {
    return sorted.filter((n) => {
      if (activeTab === 'UNREAD' && n.readAt) return false;
      if (activeTab === 'READ' && !n.readAt) return false;
      const tabCategory = TAB_CATEGORY[activeTab];
      if (tabCategory && classifyNotification(n) !== tabCategory) return false;
      if (!term) return true;
      return [n.title, n.message, n.trackingNumber, n.orderId, n.notificationCode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term));
    });
  }, [sorted, activeTab, term]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visible.slice(pageStart, pageStart + PAGE_SIZE);

  const pendingKey = markReadMutation.isPending ? markReadMutation.variables : undefined;

  const handleMarkSingleRead = (item: NotificationItemDto) => {
    setActionFeedback(null);
    markReadMutation.mutate(item.id || item.notificationCode, {
      onError: (err) => {
        setActionFeedback(
          err instanceof Error ? err.message : 'Unable to mark notification as read.'
        );
      },
    });
  };

  const handleMarkAllRead = () => {
    if (unread.length === 0) return;
    setActionFeedback(null);
    markAllMutation.mutate(unread, {
      onSuccess: ({ succeeded, failed }) => {
        if (failed > 0) {
          setActionFeedback(
            `Marked ${succeeded} notification(s) as read; ${failed} could not be updated.`
          );
        }
      },
      onError: (err) => {
        setActionFeedback(
          err instanceof Error ? err.message : 'Failed to mark all notifications as read.'
        );
      },
    });
  };

  return (
    <div className="dn-page">
      <div className="dn-wrapper">
        {/* PAGE HEADER */}
        <div className="dn-header">
          <div className="dn-header__titles">
            <h1 className="dn-header__title">Notifications</h1>
            <p className="dn-header__subtitle">
              Stay updated on deliveries, transfers, couriers, and operational exceptions.
            </p>
          </div>
          <div className="dn-header__actions">
            <button
              type="button"
              className="dn-btn dn-btn--secondary"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw size={15} className={isFetching ? 'dn-spin' : undefined} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              className="dn-btn dn-btn--primary"
              onClick={handleMarkAllRead}
              disabled={unread.length === 0 || markAllMutation.isPending || isLoading}
            >
              {markAllMutation.isPending ? (
                <Loader2 size={15} className="dn-spin" aria-hidden="true" />
              ) : (
                <CheckCheck size={15} aria-hidden="true" />
              )}
              Mark All as Read
            </button>
          </div>
        </div>

        {/* MUTATION FEEDBACK */}
        {actionFeedback && (
          <div className="dn-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {/* FILTERS */}
        <div className="dn-tabs-section">
          <div className="dn-search-bar">
            <Search size={17} color="#64748b" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search notifications..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="dn-search-input"
              aria-label="Search notifications"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="dn-clear-btn"
              >
                Clear
              </button>
            )}
          </div>

          <div className="dn-tabs-capsule" role="tablist" aria-label="Notifications filter">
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
                className={`dn-tab${activeTab === tab.key ? ' active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* LIST */}
        <div className="dn-card dn-list-card">
          {isLoading ? (
            <div className="dn-state-box" role="status">
              <div className="dn-state-box__icon">
                <Loader2 size={20} className="dn-spin" />
              </div>
              <h3 className="dn-state-box__title">Loading notifications...</h3>
              <p className="dn-state-box__desc">
                Fetching the latest updates from the SwiftDrop Notification Service.
              </p>
            </div>
          ) : isError ? (
            <div className="dn-state-box dn-state-box--error" role="alert">
              <div className="dn-state-box__icon dn-state-box__icon--error">
                <AlertCircle size={20} />
              </div>
              <h3 className="dn-state-box__title">Unable to load notifications</h3>
              <p className="dn-state-box__desc">
                {error instanceof Error
                  ? error.message
                  : 'The Notification Service is currently unavailable.'}
              </p>
              <div className="dn-state-box__actions">
                <button type="button" onClick={() => refetch()} className="dn-state-box__btn">
                  <RefreshCw size={15} /> Try Again
                </button>
              </div>
            </div>
          ) : visible.length === 0 ? (
            <div className="dn-state-box" role="status">
              <div className="dn-state-box__icon">
                <Bell size={20} />
              </div>
              <h3 className="dn-state-box__title">
                {sorted.length === 0 ? 'No notifications yet' : 'No notifications match your filters'}
              </h3>
              <p className="dn-state-box__desc">
                {sorted.length === 0
                  ? 'Updates about deliveries, transfers, couriers, and exceptions will appear here.'
                  : 'Try another status, category or search term.'}
              </p>
            </div>
          ) : (
            <>
              <ul className="dn-list">
                {pageItems.map((item) => {
                  const isUnread = !item.readAt;
                  const Icon = itemIcon(item);
                  const cat = classifyNotification(item);
                  const action = getRelatedAction(item, cat);
                  const isCompleted =
                    (item.notificationType || item.eventType || '').toUpperCase() ===
                    'DELIVERY_COMPLETED';
                  const itemKey = String(item.id ?? item.notificationCode);
                  const mutationKey = item.id || item.notificationCode;
                  const isExpanded = expanded.has(itemKey);
                  const detailsId = `dn-details-${itemKey}`;

                  return (
                    <li
                      key={itemKey}
                      className={`dn-item${isUnread ? ' dn-item--unread' : ''}${
                        isExpanded ? '' : ' dn-item--collapsed'
                      }`}
                    >
                      <div className="dn-item__icon" aria-hidden="true">
                        <Icon size={18} />
                      </div>

                      <div className="dn-item__body">
                        <div className="dn-item__head">
                          <h3 className="dn-item__title">{item.title}</h3>
                          <div className="dn-item__head-right">
                            <span className="dn-item__time" title={formatDateTime(item.createdAt)}>
                              <Clock size={12} aria-hidden="true" />
                              {formatRelative(item.createdAt)}
                            </span>
                            <button
                              type="button"
                              className={`dn-expand${isExpanded ? ' dn-expand--open' : ''}`}
                              onClick={() => toggleExpanded(itemKey)}
                              aria-expanded={isExpanded}
                              aria-controls={detailsId}
                              aria-label={
                                isExpanded ? 'Hide notification details' : 'Show notification details'
                              }
                              title={isExpanded ? 'Hide details' : 'Show details'}
                            >
                              <ChevronDown size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {!isExpanded && (
                          <div className="dn-item__meta">
                            <span className={`dn-tag${isCompleted ? ' dn-tag--done' : ''}`}>
                              {CATEGORY_LABELS[cat]}
                            </span>
                            {item.trackingNumber && (
                              <span className="dn-tracking">{item.trackingNumber}</span>
                            )}
                            <span className="dn-date">{formatDateTime(item.createdAt)}</span>
                          </div>
                        )}

                        {isExpanded && (
                          <div className="dn-item__details" id={detailsId}>
                            <p className="dn-item__message">{item.message}</p>

                            <div className="dn-item__foot">
                              <div className="dn-item__meta">
                                <span className={`dn-tag${isCompleted ? ' dn-tag--done' : ''}`}>
                                  {CATEGORY_LABELS[cat]}
                                </span>
                                {item.trackingNumber && (
                                  <span className="dn-tracking">{item.trackingNumber}</span>
                                )}
                                <span className="dn-date">{formatDateTime(item.createdAt)}</span>
                              </div>

                              <div className="dn-item__actions">
                                {action && (
                                  <Link href={action.href} className="dn-action">
                                    {action.label}
                                    <ArrowUpRight size={13} aria-hidden="true" />
                                  </Link>
                                )}
                                {isUnread ? (
                                  <button
                                    type="button"
                                    className="dn-action dn-action--mark"
                                    onClick={() => handleMarkSingleRead(item)}
                                    disabled={pendingKey === mutationKey || markAllMutation.isPending}
                                  >
                                    {pendingKey === mutationKey ? (
                                      <Loader2 size={13} className="dn-spin" aria-hidden="true" />
                                    ) : (
                                      <Check size={13} aria-hidden="true" />
                                    )}
                                    Mark as Read
                                  </button>
                                ) : (
                                  <span className="dn-read-label">Read</span>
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

              <div className="dn-pagination">
                <div className="dn-pagination-info">
                  Showing <strong>{pageStart + 1}</strong> to{' '}
                  <strong>{pageStart + pageItems.length}</strong> of{' '}
                  <strong>{visible.length}</strong> notifications
                </div>
                <div className="dn-pagination-controls">
                  <button
                    type="button"
                    className="dn-pagination-btn"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label="Go to previous page"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <span className="dn-pagination-current">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="dn-pagination-btn"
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
        .dn-page {
          width: 100%;
          box-sizing: border-box;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }

        .dn-page button,
        .dn-page input {
          font-family: inherit;
        }

        .dn-wrapper {
          max-width: 1180px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 1.35rem;
        }

        /* Header */
        .dn-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .dn-header__titles {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .dn-header__title {
          margin: 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }

        .dn-header__subtitle {
          margin: 0;
          font-size: 0.875rem;
          color: #64748b;
        }

        .dn-header__actions {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .dn-btn {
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

        .dn-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .dn-btn--secondary {
          background: #ffffff;
          border-color: #e0e5ed;
          color: #334155;
        }

        .dn-btn--secondary:hover:not(:disabled) {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #1a263b;
        }

        .dn-btn--primary {
          background: #2963f0;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.22);
        }

        .dn-btn--primary:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .dn-alert {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          padding: 0.75rem 1rem;
          border-radius: 10px;
          background: #fff5f5;
          border: 1px solid #fecaca;
          color: #b91c1c;
          font-size: 0.8125rem;
          font-weight: 500;
        }

        /* Cards */
        .dn-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }

        /* Search bar and capsule filter tabs */
        .dn-tabs-section {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .dn-search-bar {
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

        .dn-search-input {
          flex: 1;
          border: none;
          outline: none;
          font-family: inherit;
          font-size: 0.8125rem;
          color: #0f172a;
          background: transparent;
        }

        .dn-clear-btn {
          background: #f1f5f9;
          border: none;
          color: #64748b;
          font-size: 0.75rem;
          padding: 0.25rem 0.6rem;
          border-radius: 4px;
          cursor: pointer;
        }

        .dn-tabs-capsule {
          display: inline-flex;
          flex-wrap: wrap;
          max-width: 100%;
          align-items: center;
          background: #e2e8f0;
          padding: 4px;
          border-radius: 12px;
          gap: 2px;
        }

        .dn-tab {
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

        .dn-tab.active {
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        }

        /* List */
        .dn-list-card {
          padding: 1.5rem;
        }

        /* State boxes (mirrors Customer .cust-state-box) */
        .dn-state-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 0.55rem;
          padding: 2.75rem 1.5rem;
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 10px;
        }

        .dn-state-box__icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: #e0ebff;
          color: #2963f0;
          margin-bottom: 0.25rem;
        }

        .dn-state-box__title {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 700;
          color: #1a263b;
        }

        .dn-state-box__desc {
          margin: 0;
          font-size: 0.8125rem;
          color: #64748b;
          max-width: 480px;
        }

        .dn-state-box--error {
          background: #fff5f5;
          border-color: #fecaca;
        }

        .dn-state-box__icon--error {
          background: #fee2e2;
          color: #dc2626;
        }

        .dn-state-box__actions {
          display: flex;
          justify-content: center;
          margin-top: 0.5rem;
        }

        .dn-state-box__btn {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.55rem 1rem;
          border: none;
          border-radius: 8px;
          background: #2963f0;
          color: #ffffff;
          font-family: inherit;
          font-size: 0.875rem;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
        }

        .dn-state-box__btn:hover {
          background: #1d4ed8;
        }

        .dn-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .dn-item {
          display: flex;
          align-items: flex-start;
          gap: 0.85rem;
          padding: 0.95rem 1.15rem;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          transition: border-color 0.15s, background 0.15s;
        }

        .dn-item:hover {
          border-color: #cbd5e1;
          background: #f8fafc;
        }

        .dn-item--unread {
          background: #f8fafc;
          border-color: #e2e8f0;
          border-left: 4px solid #2963f0;
        }

        .dn-item--unread:hover {
          background: #ffffff;
          border-color: #cbd5e1;
          border-left-color: #2963f0;
        }

        .dn-item__icon {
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

        .dn-item__body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .dn-item__head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 1rem;
        }

        .dn-item__title {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          margin: 0;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #1a263b;
        }

        .dn-item--unread .dn-item__title {
          font-weight: 700;
        }

        .dn-item--collapsed {
          align-items: center;
        }

        .dn-item--collapsed .dn-item__head {
          align-items: center;
        }

        .dn-item__head-right {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-shrink: 0;
        }

        .dn-expand {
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

        .dn-expand:hover {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .dn-expand svg {
          transition: transform 0.2s ease;
        }

        .dn-expand--open {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .dn-expand--open svg {
          transform: rotate(180deg);
        }

        .dn-item__details {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .dn-item__time {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.6875rem;
          color: #64748b;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .dn-item__message {
          margin: 0;
          font-size: 0.8125rem;
          color: #334155;
          line-height: 1.5;
        }

        .dn-item__foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 0.2rem;
        }

        .dn-item__meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .dn-tag {
          display: inline-block;
          width: fit-content;
          padding: 2px 8px;
          border-radius: 9999px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 0.7rem;
          font-weight: 700;
        }

        .dn-tag--done {
          background: #ecfdf5;
          color: #15803d;
        }

        .dn-tracking {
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

        .dn-date {
          font-size: 0.6875rem;
          color: #64748b;
        }

        .dn-item__actions {
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .dn-action {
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

        .dn-action:hover:not(:disabled) {
          background: #eff6ff;
          border-color: #93c5fd;
          color: #2563eb;
        }

        .dn-action--mark:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .dn-read-label {
          padding: 0 0.4rem;
          font-size: 0.6875rem;
          font-weight: 600;
          color: #64748b;
        }

        /* Pagination */
        .dn-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          padding-top: 1rem;
          margin-top: 1.15rem;
          border-top: 1px solid #f1f5f9;
          font-size: 0.8125rem;
          color: #64748b;
        }

        .dn-pagination-info strong {
          color: #0f172a;
        }

        .dn-pagination-controls {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .dn-pagination-btn {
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

        .dn-pagination-btn:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #cbd5e1;
          color: #0f172a;
        }

        .dn-pagination-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .dn-pagination-current {
          font-weight: 600;
          color: #1e293b;
          font-size: 0.78rem;
        }

        .dn-spin {
          animation: dn-spin 0.8s linear infinite;
        }

        @keyframes dn-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .dn-btn:focus-visible,
        .dn-tab:focus-visible,
        .dn-action:focus-visible,
        .dn-expand:focus-visible,
        .dn-clear-btn:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(41, 99, 240, 0.3);
        }

        @media (max-width: 640px) {
          .dn-item__head {
            flex-direction: column;
            gap: 0.25rem;
          }
        }
      `}</style>
    </div>
  );
}
