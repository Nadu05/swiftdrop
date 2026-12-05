'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  MapPin,
  Package,
  PlusCircle,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getCustomerOrders, getPublicTracking } from '@/api/services/orders.api';
import type { DeliveryOrder, PublicTrackingResponse } from '@/types/order.types';

const EXCEPTION_STATUSES = [
  'CANCELLED',
  'DELIVERY_FAILED',
  'PENDING_DISPATCHER_DECISION',
  'RETURN_TO_SENDER',
  'RETURNED_TO_SENDER',
];

const PROGRESS_STAGES = [
  'Order Confirmed',
  'Picked Up',
  'In Transit',
  'Out for Delivery',
  'Delivered',
] as const;

function getStatusBadgeModifier(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'DELIVERED') return 'merchant-status-badge--delivered';
  if (EXCEPTION_STATUSES.includes(s)) return 'merchant-status-badge--exception';
  if (['CREATED', 'CONFIRMED'].includes(s)) return 'merchant-status-badge--created';
  return 'merchant-status-badge--active';
}

function getProgressStageIndex(status: string): number {
  const s = (status || '').toUpperCase();
  if (['CREATED', 'CONFIRMED'].includes(s)) return 0;
  if (['PICKUP_ASSIGNED', 'PICKED_UP', 'AT_ORIGIN_BRANCH'].includes(s)) return 1;
  if (['IN_TRANSIT', 'AT_DESTINATION_BRANCH'].includes(s)) return 2;
  if (s === 'OUT_FOR_DELIVERY') return 3;
  if (s === 'DELIVERED') return 4;
  return 0;
}

function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

function TrackingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const queryTracking = (searchParams?.get('trackingNumber') || '').trim().toUpperCase();

  const [inputValue, setInputValue] = useState(queryTracking);
  const [trackingNumber, setTrackingNumber] = useState(queryTracking);
  const [copiedTracking, setCopiedTracking] = useState(false);

  useEffect(() => {
    setInputValue(queryTracking);
    setTrackingNumber(queryTracking);
  }, [queryTracking]);

  const {
    data: tracking,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useQuery<PublicTrackingResponse>({
    queryKey: ['merchant', 'tracking', trackingNumber],
    queryFn: () => getPublicTracking(trackingNumber),
    enabled: !!trackingNumber.trim(),
    retry: false,
  });

  const { data: merchantOrders = [] } = useQuery<DeliveryOrder[]>({
    queryKey: ['merchant', 'orders', user?.userId],
    queryFn: () => getCustomerOrders(),
    enabled: !!user?.userId,
    retry: false,
  });

  const recentOrders = useMemo(() => {
    return [...merchantOrders]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, 6);
  }, [merchantOrders]);

  const matchedOrder = useMemo(() => {
    if (!tracking?.trackingNumber) return null;
    const code = tracking.trackingNumber.toUpperCase();
    return merchantOrders.find((o) => (o.trackingNumber || '').toUpperCase() === code) || null;
  }, [merchantOrders, tracking]);

  const selectTrackingNumber = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    setCopiedTracking(false);
    setInputValue(code);
    setTrackingNumber(code);
    router.replace(`/merchant/tracking?trackingNumber=${encodeURIComponent(code)}`);
  };

  const handleClear = () => {
    setCopiedTracking(false);
    setInputValue('');
    setTrackingNumber('');
    router.replace('/merchant/tracking');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    selectTrackingNumber(inputValue);
  };

  const handleCopyTracking = async (code: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedTracking(true);
      setTimeout(() => setCopiedTracking(false), 1800);
    } catch {
      // Ignore clipboard permission errors without falsely showing copied state
    }
  };

  const isException = tracking
    ? EXCEPTION_STATUSES.includes((tracking.status || '').toUpperCase())
    : false;
  const activeStage = tracking ? getProgressStageIndex(tracking.status) : 0;

  return (
    <div className="merchant-track-page">
      {/* Hero Search Card */}
      <section className="merchant-track-hero" aria-label="Parcel tracking lookup">
        <div className="merchant-track-hero__banner">
          <div>
            <div className="merchant-track-hero__eyebrow">
              <Compass className="h-3.5 w-3.5" />
              <span>Live Parcel Tracking</span>
            </div>
            <h1 className="merchant-track-hero__title">Track Your Parcel</h1>
            <p className="merchant-track-hero__subtitle">
              Look up any SwiftDrop shipment in real time to inspect hub handoffs, delivery
              progress, and chronological scan milestones.
            </p>
          </div>
        </div>

        <div className="merchant-track-hero__form-wrap">
          <form onSubmit={handleSearch} className="merchant-track-form">
            <div className="merchant-track-input-wrap">
              <Search className="merchant-track-input-wrap__icon h-4 w-4" aria-hidden="true" />
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value.toUpperCase())}
                placeholder="Enter tracking number (e.g. SD-10518)"
                aria-label="Tracking number"
                className="merchant-track-input"
              />
              {inputValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear tracking number"
                  className="merchant-track-input-clear"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading || isFetching}
              className="merchant-track-submit"
            >
              {isLoading || isFetching ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Tracking…</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>Track Parcel</span>
                </>
              )}
            </button>
          </form>
        </div>
      </section>

      {/* No Active Query Yet */}
      {!trackingNumber &&
        (recentOrders.length > 0 ? (
          <section className="merchant-track-recent" aria-label="Recent merchant shipments">
            <div className="merchant-track-recent__head">
              <h2 className="merchant-track-recent__title">
                <Package className="h-4 w-4 text-blue-600" />
                <span>Quick-Track Recent Shipments</span>
              </h2>
              <Link href="/merchant/orders" className="merchant-track-recent__link">
                View All Orders →
              </Link>
            </div>
            <div className="merchant-track-recent__list">
              {recentOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => selectTrackingNumber(order.trackingNumber)}
                  className="merchant-track-recent__item"
                >
                  <div className="merchant-track-recent__item-left">
                    <span className="merchant-track-recent__code">{order.trackingNumber}</span>
                    <span className="merchant-track-recent__meta">
                      {order.dropoffContactName || 'Recipient'} ·{' '}
                      {order.dropoffCity || 'Destination'} · {formatShortDate(order.createdAt)}
                    </span>
                  </div>
                  <div className="merchant-track-recent__item-right">
                    <span
                      className={`merchant-status-badge ${getStatusBadgeModifier(order.status)}`}
                    >
                      {(order.statusLabel || order.status || '').replace(/_/g, ' ')}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : (
          <div className="merchant-surface-card merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <Compass className="h-6 w-6" />
            </div>
            <h2 className="merchant-state-panel__title">Enter a Tracking Number</h2>
            <p className="merchant-state-panel__desc">
              Use the search bar above to inspect any SwiftDrop parcel by its tracking code, or
              create a new merchant shipment to begin tracking.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/merchant/orders/create" className="merchant-primary-btn">
                <PlusCircle className="h-4 w-4" />
                <span>Create Delivery Order</span>
              </Link>
              <Link href="/merchant/orders" className="merchant-secondary-btn">
                <span>View My Orders</span>
              </Link>
            </div>
          </div>
        ))}

      {/* Loading */}
      {trackingNumber && (isLoading || isFetching) && (
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Fetching Tracking Details…</h2>
          <p className="merchant-state-panel__desc">
            Looking up real-time status and milestone events for{' '}
            <strong className="font-mono">{trackingNumber}</strong>.
          </p>
        </div>
      )}

      {/* Error */}
      {isError && !isFetching && (
        <div className="merchant-track-error" role="alert">
          <div className="merchant-track-error__left">
            <div className="merchant-track-error__icon">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="merchant-track-error__title">Tracking Record Not Found</h2>
              <p className="merchant-track-error__desc">
                {(error as Error)?.message ||
                  `No parcel found with tracking number "${trackingNumber}". Double-check the tracking code and try again.`}
              </p>
            </div>
          </div>
          <div className="merchant-track-error__actions">
            <button type="button" onClick={() => refetch()} className="merchant-secondary-btn">
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
            <button type="button" onClick={handleClear} className="merchant-secondary-btn">
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {/* Tracking Result */}
      {tracking && !isFetching && (
        <>
          {/* Status Overview Card */}
          <section className="merchant-track-result-card" aria-label="Parcel tracking status">
            <div className="merchant-track-result__top">
              <div>
                <span className="merchant-track-result__label">Tracking Number</span>
                <div className="merchant-track-result__code-row">
                  <span className="merchant-track-result__code">{tracking.trackingNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyTracking(tracking.trackingNumber)}
                    className="merchant-prefill-btn"
                    title="Copy tracking number"
                  >
                    {copiedTracking ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                {tracking.parcelCategory && (
                  <p className="merchant-track-result__category">{tracking.parcelCategory}</p>
                )}
              </div>

              <div className="merchant-track-result__status-col">
                <span
                  className={`merchant-status-badge ${getStatusBadgeModifier(tracking.status)}`}
                >
                  {tracking.statusLabel || tracking.status.replace(/_/g, ' ')}
                </span>
                {tracking.updatedAt && (
                  <span className="merchant-track-result__updated">
                    Updated: {formatDateTime(tracking.updatedAt)}
                  </span>
                )}
                <div className="merchant-track-result__actions">
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="merchant-action-chip"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Refresh</span>
                  </button>
                  {matchedOrder && (
                    <Link
                      href={`/merchant/orders/${matchedOrder.id}`}
                      className="merchant-action-chip merchant-action-chip--primary"
                    >
                      <span>View Order Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* 5-Stage Progress Stepper or Exception Notice */}
            {isException ? (
              <div className="merchant-track-exception-notice" role="status">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Shipment exception reported:{' '}
                  <strong>{tracking.statusLabel || tracking.status.replace(/_/g, ' ')}</strong>.
                  Check the delivery timeline below for latest hub updates.
                </span>
              </div>
            ) : (
              <div className="merchant-track-stepper" aria-label="Delivery progress">
                {PROGRESS_STAGES.map((stageLabel, idx) => {
                  const isDone = idx < activeStage || (idx === 4 && activeStage === 4);
                  const isCurrent = idx === activeStage && activeStage < 4;
                  const stateCls = isCurrent
                    ? 'merchant-track-step--current'
                    : isDone
                      ? 'merchant-track-step--done'
                      : '';
                  return (
                    <div key={stageLabel} className={`merchant-track-step ${stateCls}`}>
                      <span className="merchant-track-step__node">
                        {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span className="merchant-track-step__label">{stageLabel}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Route & Hub Summary */}
            {(tracking.origin || tracking.destination) && (
              <div className="merchant-track-route-grid">
                <div className="merchant-track-route-node">
                  <div className="merchant-track-route-node__icon merchant-track-route-node__icon--origin">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="merchant-track-route-node__label">Origin</span>
                    <span className="merchant-track-route-node__val">
                      {tracking.origin || 'Origin Location'}
                    </span>
                    {tracking.branch && (
                      <span className="merchant-track-route-node__sub">
                        Hub: {tracking.branch}
                      </span>
                    )}
                  </div>
                </div>

                <div className="merchant-track-route-mid">
                  <ArrowRight className="h-4 w-4" />
                  {tracking.distanceKm != null && Number(tracking.distanceKm) > 0 && (
                    <span className="merchant-track-route-dist">{tracking.distanceKm} km</span>
                  )}
                </div>

                <div className="merchant-track-route-node">
                  <div className="merchant-track-route-node__icon merchant-track-route-node__icon--dest">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="merchant-track-route-node__label">Destination</span>
                    <span className="merchant-track-route-node__val">
                      {tracking.destination || 'Destination Location'}
                    </span>
                    {tracking.destinationBranch && (
                      <span className="merchant-track-route-node__sub">
                        Hub: {tracking.destinationBranch}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Estimated Delivery Callout */}
            {tracking.estimatedDelivery && (
              <div className="merchant-track-eta">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  <strong>Estimated Delivery:</strong> {tracking.estimatedDelivery}
                </span>
              </div>
            )}
          </section>

          {/* Chronological Timeline Card */}
          <section className="merchant-track-timeline-card" aria-label="Delivery milestone events">
            <div className="merchant-track-timeline__header">
              <h2 className="merchant-track-timeline__title">
                <Clock className="h-4 w-4 text-blue-600" />
                <span>Delivery Timeline</span>
              </h2>
              <span className="merchant-track-timeline__count">
                {Array.isArray(tracking.events) ? tracking.events.length : 0}{' '}
                {Array.isArray(tracking.events) && tracking.events.length === 1
                  ? 'event'
                  : 'events'}
              </span>
            </div>

            {Array.isArray(tracking.events) && tracking.events.length > 0 ? (
              <ol className="merchant-track-timeline">
                {[...tracking.events].reverse().map((event, idx) => {
                  const isLatest = idx === 0;
                  return (
                    <li
                      key={`${event.status}-${event.timestamp || idx}`}
                      className={`merchant-track-event ${
                        isLatest ? 'merchant-track-event--latest' : ''
                      }`}
                    >
                      <div className="merchant-track-event__rail">
                        <span className="merchant-track-event__dot">
                          {isLatest ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <span className="merchant-track-event__inner-dot" />
                          )}
                        </span>
                      </div>
                      <div className="merchant-track-event__body">
                        <div className="merchant-track-event__head">
                          <span className="merchant-track-event__title">
                            {event.statusLabel || event.status.replace(/_/g, ' ')}
                          </span>
                          {event.timestamp && (
                            <span className="merchant-track-event__time">
                              {formatDateTime(event.timestamp)}
                            </span>
                          )}
                        </div>
                        {event.location && (
                          <div className="merchant-track-event__location">
                            <MapPin className="h-3 w-3" />
                            <span>{event.location}</span>
                          </div>
                        )}
                        {event.description && (
                          <p className="merchant-track-event__desc">{event.description}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="merchant-state-panel">
                <div className="merchant-state-panel__icon">
                  <Package className="h-6 w-6" />
                </div>
                <h3 className="merchant-state-panel__title">No Scan Events Recorded Yet</h3>
                <p className="merchant-state-panel__desc">
                  Tracking milestones will appear here as soon as the parcel is scanned by our
                  courier or origin hub.
                </p>
              </div>
            )}
          </section>

          {/* Compact Recent Shipments Switcher */}
          {recentOrders.length > 0 && (
            <section className="merchant-track-recent" aria-label="Switch tracked shipment">
              <div className="merchant-track-recent__head">
                <h2 className="merchant-track-recent__title">
                  <Package className="h-4 w-4 text-blue-600" />
                  <span>Your Recent Shipments</span>
                </h2>
                <Link href="/merchant/orders" className="merchant-track-recent__link">
                  View All Orders →
                </Link>
              </div>
              <div className="merchant-track-recent__list">
                {recentOrders.map((order) => {
                  const isCurrent =
                    (order.trackingNumber || '').toUpperCase() ===
                    tracking.trackingNumber.toUpperCase();
                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => selectTrackingNumber(order.trackingNumber)}
                      className={`merchant-track-recent__item ${
                        isCurrent ? 'merchant-track-recent__item--active' : ''
                      }`}
                    >
                      <div className="merchant-track-recent__item-left">
                        <span className="merchant-track-recent__code">{order.trackingNumber}</span>
                        <span className="merchant-track-recent__meta">
                          {order.dropoffContactName || 'Recipient'} ·{' '}
                          {order.dropoffCity || 'Destination'} · {formatShortDate(order.createdAt)}
                        </span>
                      </div>
                      <div className="merchant-track-recent__item-right">
                        <span
                          className={`merchant-status-badge ${getStatusBadgeModifier(order.status)}`}
                        >
                          {(order.statusLabel || order.status || '').replace(/_/g, ' ')}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function MerchantTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="merchant-track-page">
          <div className="merchant-surface-card merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <RefreshCw className="h-6 w-6 animate-spin" />
            </div>
            <h2 className="merchant-state-panel__title">Loading Tracking Workspace…</h2>
          </div>
        </div>
      }
    >
      <TrackingContent />
    </Suspense>
  );
}
