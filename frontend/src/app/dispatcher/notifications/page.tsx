'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type { NotificationItemDto } from '@/api/services/notifications.api';
import {
  useDispatcherNotifications,
  useMarkAllDispatcherNotificationsRead,
  useMarkDispatcherNotificationRead,
} from '@/hooks/api/use-dispatcher-notifications';

type ReadFilter = 'ALL' | 'UNREAD' | 'READ';
type NotificationCategory =
  | 'ALL'
  | 'DELIVERY'
  | 'COURIER'
  | 'TRANSFER'
  | 'EXCEPTION'
  | 'SYSTEM';

const PAGE_SIZE = 10;

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  ALL: 'All Categories',
  DELIVERY: 'Delivery Updates',
  COURIER: 'Courier Updates',
  TRANSFER: 'Inter-Branch Transfers',
  EXCEPTION: 'Exceptions & Alerts',
  SYSTEM: 'System',
};

function classifyNotification(item: NotificationItemDto): Exclude<NotificationCategory, 'ALL'> {
  const combined = `${item.eventType || ''} ${item.notificationType || ''}`.toUpperCase();

  if (
    combined.includes('EXCEPTION') ||
    combined.includes('DISCREPANCY') ||
    combined.includes('ESCALAT') ||
    combined.includes('FAILED') ||
    combined.includes('RETURN')
  ) {
    return 'EXCEPTION';
  }
  if (combined.includes('TRANSFER') || combined.includes('MANIFEST')) {
    return 'TRANSFER';
  }
  if (
    combined.includes('COURIER') ||
    combined.includes('PICKUP_ASSIGNED') ||
    combined.includes('REASSIGN')
  ) {
    return 'COURIER';
  }
  if (
    combined.includes('DELIVER') ||
    combined.includes('OUT_FOR_DELIVERY') ||
    combined.includes('DISPATCH_ALERT') ||
    combined.includes('ORDER_')
  ) {
    return 'DELIVERY';
  }
  return 'SYSTEM';
}

function isUrgentNotification(item: NotificationItemDto): boolean {
  const combined = `${item.eventType || ''} ${item.notificationType || ''} ${item.title || ''}`.toUpperCase();
  return (
    combined.includes('URGENT') ||
    combined.includes('EXCEPTION') ||
    combined.includes('ESCALAT') ||
    combined.includes('MAX ATTEMPTS')
  );
}

function getRelatedLink(
  item: NotificationItemDto,
  category: Exclude<NotificationCategory, 'ALL'>
): { href: string; label: string } | null {
  const combined = `${item.eventType || ''} ${item.notificationType || ''}`.toUpperCase();

  if (category === 'EXCEPTION') {
    return { href: '/dispatcher/delivery-history', label: 'Review Exception' };
  }
  if (category === 'TRANSFER') {
    return { href: '/dispatcher/transfers', label: 'View Transfers' };
  }
  if (category === 'COURIER') {
    if (combined.includes('PICKUP')) {
      return { href: '/dispatcher/deliveries', label: 'View Pickup Queue' };
    }
    return { href: '/dispatcher/assignments', label: 'View Assignments' };
  }
  if (category === 'DELIVERY') {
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

function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return 'Unknown time';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString('en-LK', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatExactTime(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-LK', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderCategoryIcon(category: Exclude<NotificationCategory, 'ALL'>) {
  switch (category) {
    case 'EXCEPTION':
      return <AlertTriangle size={17} aria-hidden="true" />;
    case 'TRANSFER':
      return <ArrowLeftRight size={17} aria-hidden="true" />;
    case 'COURIER':
      return <UserCheck size={17} aria-hidden="true" />;
    case 'DELIVERY':
      return <Truck size={17} aria-hidden="true" />;
    default:
      return <Bell size={17} aria-hidden="true" />;
  }
}

export default function DispatcherNotificationsPage() {
  const {
    notifications,
    unreadCount,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useDispatcherNotifications();

  const markReadMutation = useMarkDispatcherNotificationRead();
  const markAllReadMutation = useMarkAllDispatcherNotificationsRead();

  const [readFilter, setReadFilter] = useState<ReadFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const sortedNotifications = useMemo(() => {
    return [...notifications].sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }, [notifications]);

  const searchMatchedNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedNotifications;
    return sortedNotifications.filter((item) => {
      const haystack = [
        item.title,
        item.message,
        item.trackingNumber,
        item.orderId,
        item.notificationCode,
        item.eventType,
        item.notificationType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sortedNotifications, searchQuery]);

  // Tab counts respect the active category + search query so every count matches what clicking that tab will show
  const tabCounts = useMemo(() => {
    const inCategory =
      categoryFilter === 'ALL'
        ? searchMatchedNotifications
        : searchMatchedNotifications.filter(
            (item) => classifyNotification(item) === categoryFilter
          );
    const unread = inCategory.filter((item) => !item.readAt).length;
    return {
      all: inCategory.length,
      unread,
      read: inCategory.length - unread,
    };
  }, [searchMatchedNotifications, categoryFilter]);

  // Category counts respect the active read status + search query so every pill count matches the list
  const categoryCounts = useMemo(() => {
    const inReadStatus = searchMatchedNotifications.filter((item) => {
      const isUnread = !item.readAt;
      if (readFilter === 'UNREAD') return isUnread;
      if (readFilter === 'READ') return !isUnread;
      return true;
    });
    const counts: Record<NotificationCategory, number> = {
      ALL: inReadStatus.length,
      DELIVERY: 0,
      COURIER: 0,
      TRANSFER: 0,
      EXCEPTION: 0,
      SYSTEM: 0,
    };
    inReadStatus.forEach((n) => {
      counts[classifyNotification(n)] += 1;
    });
    return counts;
  }, [searchMatchedNotifications, readFilter]);

  const filteredNotifications = useMemo(() => {
    return searchMatchedNotifications.filter((item) => {
      const isUnread = !item.readAt;
      if (readFilter === 'UNREAD' && !isUnread) return false;
      if (readFilter === 'READ' && isUnread) return false;

      const category = classifyNotification(item);
      if (categoryFilter !== 'ALL' && category !== categoryFilter) return false;

      return true;
    });
  }, [searchMatchedNotifications, readFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredNotifications.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNotifications = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredNotifications.slice(start, start + PAGE_SIZE);
  }, [filteredNotifications, safePage]);

  const handleFilterReset = () => {
    setReadFilter('ALL');
    setCategoryFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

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
    const unreadItems = sortedNotifications.filter((n) => !n.readAt);
    if (unreadItems.length === 0) return;
    setActionFeedback(null);
    markAllReadMutation.mutate(unreadItems, {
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

  const hasActiveFilters =
    readFilter !== 'ALL' || categoryFilter !== 'ALL' || searchQuery.trim().length > 0;

  return (
    <div className="dispatcher-overview">
      {/* Page Header */}
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <h1 className="dispatcher-overview__title">Notifications</h1>
            {!isLoading && !isError && (
              <span
                className={`dispatcher-status-badge ${
                  unreadCount > 0
                    ? 'dispatcher-status-badge--info'
                    : 'dispatcher-status-badge--neutral'
                }`}
              >
                {unreadCount} unread
              </span>
            )}
          </div>
          <p className="dispatcher-overview__subtitle">
            Stay updated on deliveries, transfers, couriers, and operational exceptions.
          </p>
        </div>

        <div className="dispatcher-overview__actions">
          <button
            type="button"
            className="dispatcher-action-btn-secondary"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              size={15}
              className={isFetching ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            <span>{isFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="dispatcher-action-btn-primary"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markAllReadMutation.isPending || isLoading}
          >
            <CheckCheck size={15} aria-hidden="true" />
            <span>
              {markAllReadMutation.isPending ? 'Updating…' : 'Mark All as Read'}
            </span>
          </button>
        </div>
      </header>

      {/* Action / Mutation Feedback */}
      {actionFeedback && (
        <div className="dispatcher-reports-alert dispatcher-reports-alert--error" role="alert">
          <AlertCircle size={17} aria-hidden="true" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <section className="dispatcher-card dispatcher-notif-toolbar" aria-label="Notification filters">
        <div className="dispatcher-notif-toolbar__top">
          {/* Read Status Tabs */}
          <div className="dispatcher-notif-tabs" role="tablist" aria-label="Read status filter">
            {(
              [
                { id: 'ALL', label: 'All', count: tabCounts.all },
                { id: 'UNREAD', label: 'Unread', count: tabCounts.unread },
                { id: 'READ', label: 'Read', count: tabCounts.read },
              ] as const
            ).map((tab) => {
              const active = readFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`dispatcher-notif-tab${active ? ' dispatcher-notif-tab--active' : ''}`}
                  onClick={() => {
                    setReadFilter(tab.id);
                    setCurrentPage(1);
                  }}
                >
                  <span>{tab.label}</span>
                  <span className="dispatcher-notif-tab__count">{tab.count}</span>
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="dispatcher-notif-search">
            <Search size={15} className="dispatcher-notif-search__icon" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search title, tracking number, or message…"
              aria-label="Search notifications"
              className="dispatcher-notif-search__input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="dispatcher-notif-search__clear"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="dispatcher-notif-categories" role="group" aria-label="Category filter">
          {(['ALL', 'DELIVERY', 'COURIER', 'TRANSFER', 'EXCEPTION', 'SYSTEM'] as const).map(
            (cat) => {
              const count = categoryCounts[cat];
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`dispatcher-notif-pill${active ? ' dispatcher-notif-pill--active' : ''}`}
                  onClick={() => {
                    setCategoryFilter(cat);
                    setCurrentPage(1);
                  }}
                >
                  <span>{CATEGORY_LABELS[cat]}</span>
                  <span className="dispatcher-notif-pill__count">{count}</span>
                </button>
              );
            }
          )}
          {hasActiveFilters && (
            <button
              type="button"
              className="dispatcher-notif-pill"
              onClick={handleFilterReset}
              style={{ marginLeft: 'auto', color: '#2563eb', borderColor: '#bfdbfe' }}
            >
              <X size={12} aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </section>

      {/* Main Notification List Container */}
      <section className="dispatcher-card dispatcher-notif-list-card" aria-label="Notification list">
        {isLoading ? (
          <div className="dispatcher-notif-state" role="status" aria-live="polite">
            <RefreshCw size={22} className="animate-spin text-blue-600" aria-hidden="true" />
            <p className="dispatcher-notif-state__title">Loading notifications…</p>
            <p className="dispatcher-notif-state__desc">
              Fetching live operational alerts from Notification Service.
            </p>
          </div>
        ) : isError ? (
          <div className="dispatcher-notif-state" role="alert">
            <AlertCircle size={24} className="text-red-500" aria-hidden="true" />
            <p className="dispatcher-notif-state__title">Unable to load notifications</p>
            <p className="dispatcher-notif-state__desc">
              {error instanceof Error
                ? error.message
                : 'The notification service is temporarily unavailable.'}
            </p>
            <button
              type="button"
              className="dispatcher-action-btn-secondary"
              onClick={() => refetch()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="dispatcher-notif-state">
            <Bell size={24} className="text-slate-400" aria-hidden="true" />
            <p className="dispatcher-notif-state__title">
              {hasActiveFilters ? 'No matching notifications' : 'You’re all caught up'}
            </p>
            <p className="dispatcher-notif-state__desc">
              {hasActiveFilters
                ? 'Try adjusting your read status, category filter, or search query.'
                : 'Operational alerts for deliveries, transfers, couriers, and exceptions will appear here.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="dispatcher-action-btn-secondary"
                onClick={handleFilterReset}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <ul className="dispatcher-notif-list">
              {paginatedNotifications.map((item) => {
                const isUnread = !item.readAt;
                const category = classifyNotification(item);
                const urgent = isUrgentNotification(item);
                const relatedLink = getRelatedLink(item, category);
                const isMarkingThis =
                  markReadMutation.isPending &&
                  (markReadMutation.variables === item.id ||
                    markReadMutation.variables === item.notificationCode);

                return (
                  <li
                    key={item.id || item.notificationCode}
                    className={`dispatcher-notif-item${
                      isUnread ? ' dispatcher-notif-item--unread' : ''
                    }${urgent && isUnread ? ' dispatcher-notif-item--urgent' : ''}`}
                  >
                    <div
                      className={`dispatcher-notif-item__icon dispatcher-notif-item__icon--${category.toLowerCase()}`}
                    >
                      {renderCategoryIcon(category)}
                    </div>

                    <div className="dispatcher-notif-item__body">
                      <div className="dispatcher-notif-item__header">
                        <div className="dispatcher-notif-item__title-row">
                          {isUnread && (
                            <span
                              className="dispatcher-notif-item__dot"
                              aria-label="Unread"
                              title="Unread"
                            />
                          )}
                          <h2 className="dispatcher-notif-item__title">{item.title}</h2>
                          {urgent && (
                            <span className="dispatcher-status-badge dispatcher-status-badge--danger">
                              Urgent
                            </span>
                          )}
                        </div>

                        <div
                          className="dispatcher-notif-item__time"
                          title={formatExactTime(item.createdAt)}
                        >
                          <Clock size={12} aria-hidden="true" />
                          <span>{formatRelativeTime(item.createdAt)}</span>
                        </div>
                      </div>

                      <p className="dispatcher-notif-item__message">{item.message}</p>

                      <div className="dispatcher-notif-item__meta-row">
                        <div className="dispatcher-notif-item__tags">
                          <span className="dispatcher-notif-tag">
                            {CATEGORY_LABELS[category]}
                          </span>
                          {item.trackingNumber && (
                            <span className="dispatcher-notif-tag dispatcher-notif-tag--mono">
                              {item.trackingNumber}
                            </span>
                          )}
                          {item.createdAt && (
                            <span className="dispatcher-notif-item__exact-time">
                              {formatExactTime(item.createdAt)}
                            </span>
                          )}
                        </div>

                        <div className="dispatcher-notif-item__actions">
                          {relatedLink && (
                            <Link
                              href={relatedLink.href}
                              className="dispatcher-notif-action-link"
                            >
                              <span>{relatedLink.label}</span>
                              <ArrowUpRight size={13} aria-hidden="true" />
                            </Link>
                          )}

                          {isUnread ? (
                            <button
                              type="button"
                              className="dispatcher-notif-read-btn"
                              onClick={() => handleMarkSingleRead(item)}
                              disabled={isMarkingThis}
                            >
                              <Check size={13} aria-hidden="true" />
                              <span>{isMarkingThis ? 'Saving…' : 'Mark as Read'}</span>
                            </button>
                          ) : (
                            <span className="dispatcher-notif-read-label">Read</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Pagination Footer */}
            <div className="dispatcher-notif-pagination">
              <span className="dispatcher-notif-pagination__summary">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filteredNotifications.length)} of{' '}
                {filteredNotifications.length} notification
                {filteredNotifications.length === 1 ? '' : 's'}
              </span>

              <div className="dispatcher-notif-pagination__controls">
                <button
                  type="button"
                  className="dispatcher-action-btn-secondary"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <span className="dispatcher-notif-pagination__page">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="dispatcher-action-btn-secondary"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
