'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MapPin,
  Package,
  Phone,
  Scale,
  ShieldCheck,
  Truck,
  User,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getOrderById, OrderApiError } from '@/api/services/orders.api';
import type { DeliveryOrder } from '@/types/order.types';
import {
  completedStepTime,
  isDeliveryFailedStatus,
  latestEventPerStage,
  milestonesForStatus,
  resolveMilestoneStageIndex,
} from '@/lib/delivery-milestones';

const formatDateTime = (value?: string) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatFee = (currency: string, value?: number | string | null) => {
  const n = Number(value || 0);
  return `${currency} ${n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const initials = (name?: string) =>
  (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '—';

function statusTone(order: DeliveryOrder) {
  if (order.status === 'CANCELLED') return 'red';
  if (order.status === 'DELIVERY_FAILED') return 'amber';
  if (order.status === 'DELIVERED') return 'green';
  return 'blue';
}

export default function OrderDetailsPage() {
  const params = useParams();
  const id = params?.id as string;

  const [copied, setCopied] = useState<boolean>(false);

  const {
    data: order,
    isLoading,
    error: errorRaw,
    refetch: fetchOrder,
  } = useQuery({
    queryKey: ['customer-order', id],
    queryFn: () => getOrderById(id),
    enabled: Boolean(id),
    retry: false,
  });

  const errorObj = errorRaw as OrderApiError | null;
  const error = errorObj?.message || null;

  const handleCopy = () => {
    if (order?.trackingNumber) {
      navigator.clipboard.writeText(order.trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const currentStatusIndex = resolveMilestoneStageIndex(order?.status);
  const isCancelled = order?.status === 'CANCELLED';
  const isDelivered = order?.status === 'DELIVERED';
  const isFailed = isDeliveryFailedStatus(order?.status);
  const MILESTONES = milestonesForStatus(order?.status);
  const currency = order?.currency || 'LKR';
  const stageEvents = latestEventPerStage(order?.trackingEvents, order?.status);

  const summaryItems: { icon: LucideIcon; label: string; value: string }[] = order
    ? [
        {
          icon: Building2,
          label: 'Branch Operations',
          value: order.originBranchName || order.branch || 'Not assigned yet',
        },
        {
          icon: Package,
          label: 'Parcel Category',
          value: order.parcelSize ? `${order.parcelSize} Parcel` : 'Standard Parcel',
        },
        { icon: Scale, label: 'Weight', value: order.weightKg ? `${order.weightKg} kg` : '—' },
        { icon: User, label: 'Assigned Courier', value: order.courierName || 'Not assigned yet' },
      ]
    : [];

  return (
    <div className="dd-page">
      <div className="dd-wrapper">
        {/* Page header */}
        <div className="dd-header">
          <div className="dd-header__titles">
            <h1 className="dd-header__title">Delivery Details</h1>
            <p className="dd-header__subtitle">Follow your parcel&apos;s progress and see everything about this delivery.</p>
          </div>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="dd-card dd-state">
            <Loader2 size={34} color="#2963f0" className="dd-spin" />
            <div className="dd-state__title">Loading delivery details...</div>
            <p className="dd-state__text">Fetching Order #{id} from Order Service</p>
          </div>
        )}

        {/* Error */}
        {!isLoading && error && (
          <div className="dd-card dd-state dd-state--error">
            <div className="dd-state__icon">
              <AlertCircle size={26} color="#dc2626" />
            </div>
            <div className="dd-state__title">Delivery Details Unavailable</div>
            <p className="dd-state__text">{error}</p>
            <div className="dd-state__actions">
              {errorObj?.status === 401 && (
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/bookings/${id}`)}`}
                  className="dd-btn dd-btn--primary"
                >
                  Sign In
                </Link>
              )}
              <button type="button" onClick={() => fetchOrder()} className="dd-btn dd-btn--secondary">
                Retry
              </button>
              <Link href="/bookings" className="dd-btn dd-btn--primary">
                Return to Deliveries
              </Link>
            </div>
          </div>
        )}

        {!isLoading && !error && order && (
          <>
            {/* Summary card */}
            <div className="dd-card dd-summary">
              <div className="dd-summary__top">
                <div className="dd-summary__id">
                  <div className="dd-summary__tracking">
                    <span className="dd-summary__number">{order.trackingNumber}</span>
                    <button type="button" onClick={handleCopy} className="dd-copy">
                      {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="dd-summary__meta">
                    <span>Order ID:</span>
                    <span className="dd-order-chip">#{order.id}</span>
                    <span className="dd-dot">·</span>
                    <span>Booked on {formatDateTime(order.createdAt)}</span>
                  </div>
                </div>

                <div className="dd-summary__fee">
                  <span className={`dd-status dd-status--${statusTone(order)}`}>
                    <span className="dd-status__dot" />
                    {order.statusLabel || order.status}
                  </span>
                  <span className="dd-summary__fee-label">Total Delivery Fee</span>
                  <span className="dd-summary__fee-value">{formatFee(currency, order.deliveryFee)}</span>
                  <span className="dd-summary__pay">
                    {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid'}
                  </span>
                </div>
              </div>

              <div className="dd-summary__items">
                {summaryItems.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="dd-summary__item">
                    <span className="dd-summary__item-icon">
                      <Icon size={14} />
                    </span>
                    <div>
                      <div className="dd-label">{label}</div>
                      <div className="dd-summary__item-value">{value}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="dd-grid">
              {/* Delivery milestones */}
              <div className="dd-card dd-panel dd-milestones">
                <div className="dd-panel__head">
                  <span className="dd-panel__icon dd-panel__icon--blue">
                    <Truck size={15} />
                  </span>
                  <div className="dd-panel__titles">
                    <div className="dd-panel__title">Delivery Milestones</div>
                    <div className="dd-panel__subtitle">Authoritative parcel lifecycle progression</div>
                  </div>
                  <span className="dd-step-chip">
                    {isCancelled ? 'Cancelled' : `Step ${currentStatusIndex + 1} of ${MILESTONES.length}`}
                  </span>
                </div>

                {isCancelled && (
                  <div className="dd-cancelled">
                    <XCircle size={15} /> This order was cancelled and will not be delivered.
                  </div>
                )}

                <ol className="dd-timeline">
                  {MILESTONES.map((milestone, idx) => {
                    const isDone = !isCancelled && (idx < currentStatusIndex || (isDelivered && idx === currentStatusIndex));
                    const isFailedStep = isFailed && idx === currentStatusIndex;
                    const isCurrent = !isCancelled && !isDone && !isFailedStep && idx === currentStatusIndex;
                    const state = isDone ? 'done' : isFailedStep ? 'failed' : isCurrent ? 'current' : 'upcoming';
                    const nextReached = !isCancelled && idx < currentStatusIndex;
                    const event = stageEvents.get(idx);
                    // A completed step with no event of its own shows when it was passed (next recorded step's time).
                    const doneTime =
                      !event && isDone
                        ? completedStepTime(idx, currentStatusIndex, stageEvents, order.updatedAt || order.createdAt)
                        : undefined;
                    return (
                      <li key={milestone.label} className={`dd-step dd-step--${state}`}>
                        <div className="dd-step__rail">
                          <span className="dd-step__marker">
                            {isDone ? (
                              <Check size={12} strokeWidth={3} />
                            ) : isFailedStep ? (
                              <X size={12} strokeWidth={3} />
                            ) : isCurrent ? (
                              <span />
                            ) : (
                              idx + 1
                            )}
                          </span>
                          {idx < MILESTONES.length - 1 && (
                            <span
                              className={`dd-step__line ${
                                nextReached ? 'dd-step__line--done' : isCurrent ? 'dd-step__line--current' : ''
                              }`}
                            />
                          )}
                        </div>
                        <div className="dd-step__body">
                          <div className="dd-step__label">{milestone.label}</div>
                          <div className="dd-step__desc">{milestone.desc}</div>
                          <div className="dd-step__sub">
                            {event
                              ? `${formatDateTime(event.timestamp)}${event.location ? ` · ${event.location}` : ''}`
                              : doneTime
                                ? formatDateTime(doneTime)
                                : milestone.sub}
                          </div>
                        </div>
                        {isDone && <span className="dd-badge dd-badge--done">Completed</span>}
                        {isCurrent && <span className="dd-badge dd-badge--current">Current Status</span>}
                        {isFailedStep && <span className="dd-badge dd-badge--failed">Delivery Failed</span>}
                      </li>
                    );
                  })}
                </ol>

                {order.courierName ? (
                  <div className="dd-courier">
                    <span className="dd-courier__avatar">{initials(order.courierName)}</span>
                    <div className="dd-courier__info">
                      <div className="dd-courier__name">
                        {order.courierName}
                        <span className="dd-courier__verified">
                          <CheckCircle2 size={11} /> Verified Courier
                        </span>
                      </div>
                      <div className="dd-courier__meta">
                        {[order.courierPhone, order.courierVehicle].filter(Boolean).join(' · ') || 'SwiftDrop courier'}
                      </div>
                    </div>
                    {order.courierPhone && (
                      <a href={`tel:${order.courierPhone}`} className="dd-courier__call">
                        <Phone size={12} /> Call
                      </a>
                    )}
                  </div>
                ) : (
                  !isCancelled &&
                  !isDelivered && (
                    <div className="dd-courier dd-courier--empty">
                      <span className="dd-courier__avatar dd-courier__avatar--empty">
                        <UserCheck size={15} />
                      </span>
                      <div className="dd-courier__info">
                        <div className="dd-courier__name">Courier not assigned yet</div>
                        <div className="dd-courier__meta">We will show your courier here once one is assigned.</div>
                      </div>
                    </div>
                  )
                )}
              </div>

              <div className="dd-side">
                {/* Pickup & sender */}
                <div className="dd-card dd-panel">
                  <div className="dd-panel__head">
                    <span className="dd-panel__icon dd-panel__icon--blue">
                      <MapPin size={15} />
                    </span>
                    <div className="dd-panel__titles">
                      <div className="dd-panel__title">Pickup &amp; Sender Details</div>
                      <div className="dd-panel__subtitle">Origin verification</div>
                    </div>
                  </div>
                  <div className="dd-place">
                  <div>
                    <div className="dd-label">Pickup Address</div>
                    <div className="dd-value">{order.pickupAddress || '—'}</div>
                  </div>
                  <div>
                    <div className="dd-label">Pickup Branch</div>
                    <div className="dd-value">{order.originBranchName || order.branch || 'Not assigned yet'}</div>
                  </div>
                  </div>
                  <div className="dd-contact">
                    <div>
                      <div className="dd-label dd-label--icon">
                        <User size={10} /> Contact Name
                      </div>
                      <div className="dd-contact__value">{order.pickupContactName || '—'}</div>
                    </div>
                    <div>
                      <div className="dd-label dd-label--icon">
                        <Phone size={10} /> Phone Number
                      </div>
                      <div className="dd-contact__value">{order.pickupContactPhone || '—'}</div>
                    </div>
                  </div>
                </div>

                {/* Recipient & destination */}
                <div className="dd-card dd-panel">
                  <div className="dd-panel__head">
                    <span className="dd-panel__icon dd-panel__icon--green">
                      <MapPin size={15} />
                    </span>
                    <div className="dd-panel__titles">
                      <div className="dd-panel__title">Recipient &amp; Destination</div>
                      <div className="dd-panel__subtitle">Drop-off destination</div>
                    </div>
                  </div>
                  <div className="dd-place">
                  <div>
                    <div className="dd-label">Delivery Destination</div>
                    <div className="dd-value">{order.dropoffAddress || '—'}</div>
                  </div>
                  <div>
                    <div className="dd-label">Delivery Branch</div>
                    <div className="dd-value">{order.destinationBranchName || 'Not assigned yet'}</div>
                  </div>
                  </div>
                  <div className="dd-contact">
                    <div>
                      <div className="dd-label dd-label--icon">
                        <User size={10} /> Recipient Name
                      </div>
                      <div className="dd-contact__value">{order.dropoffContactName || '—'}</div>
                    </div>
                    <div>
                      <div className="dd-label dd-label--icon">
                        <Phone size={10} /> Recipient Phone
                      </div>
                      <div className="dd-contact__value">{order.dropoffContactPhone || '—'}</div>
                    </div>
                  </div>
                </div>

                {/* Parcel specifications */}
                <div className="dd-card dd-panel">
                  <div className="dd-panel__head">
                    <span className="dd-panel__icon dd-panel__icon--purple">
                      <Package size={15} />
                    </span>
                    <div className="dd-panel__titles">
                      <div className="dd-panel__title">Parcel Specifications</div>
                      <div className="dd-panel__subtitle">Package details</div>
                    </div>
                  </div>
                  <div className="dd-specs">
                    <div className="dd-spec">
                      <div className="dd-label">Description</div>
                      <div className="dd-contact__value">{order.parcelDescription || 'General Cargo'}</div>
                    </div>
                    <div className="dd-spec">
                      <div className="dd-label">Size Category</div>
                      <div className="dd-spec__size">
                        <span className="dd-size-pill">{order.parcelSize || 'STANDARD'}</span>
                        <span className="dd-contact__value">{order.weightKg ? `${order.weightKg} kg` : '—'}</span>
                      </div>
                    </div>
                  </div>
                  {order.deliveryInstructions && (
                    <div className="dd-spec">
                      <div className="dd-label dd-label--icon">
                        <ShieldCheck size={10} /> Special Instructions
                      </div>
                      <div className="dd-step__desc">&ldquo;{order.deliveryInstructions}&rdquo;</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <style jsx global>{`
        /* Head Office (organization) font and type scale */
        .dd-page {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f4f7fb;
          padding: 1.75rem 2rem 3rem;
          box-sizing: border-box;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }
        .dd-page button,
        .dd-page input {
          font-family: inherit;
        }
        .dd-wrapper {
          max-width: 1100px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 1.1rem;
        }

        /* Header */
        .dd-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 0.35rem;
        }
        .dd-header__titles {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }
        .dd-header__title {
          margin: 0;
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }
        .dd-header__subtitle {
          margin: 0;
          font-size: 0.875rem;
          color: #64748b;
        }
        .dd-btn {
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
          text-decoration: none;
          transition: all 0.15s ease;
        }
        .dd-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .dd-btn--secondary {
          background: #ffffff;
          border-color: #e0e5ed;
          color: #334155;
        }
        .dd-btn--secondary:hover:not(:disabled) {
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #1a263b;
        }
        .dd-btn--primary {
          background: #2963f0;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(37, 99, 235, 0.22);
        }
        .dd-btn--primary:hover:not(:disabled) {
          background: #1d4ed8;
        }
        .dd-btn:focus-visible,
        .dd-copy:focus-visible,
        .dd-courier__call:focus-visible {
          outline: 2px solid #2963f0;
          outline-offset: 2px;
        }

        .dd-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          box-sizing: border-box;
        }

        /* Loading / error */
        .dd-state {
          padding: 3.5rem 2rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 0.6rem;
        }
        .dd-state--error {
          border-color: #fecaca;
          background: #fef2f2;
        }
        .dd-state__icon {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: #fee2e2;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dd-state__title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #1a263b;
        }
        .dd-state--error .dd-state__title {
          color: #991b1b;
        }
        .dd-state__text {
          margin: 0;
          font-size: 0.85rem;
          color: #64748b;
          max-width: 500px;
        }
        .dd-state__actions {
          display: flex;
          gap: 0.65rem;
          flex-wrap: wrap;
          justify-content: center;
          margin-top: 0.4rem;
        }

        /* Shared labels */
        .dd-label {
          font-size: 0.66rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .dd-label--icon {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
        }
        .dd-value {
          margin-top: 0.3rem;
          font-size: 0.875rem;
          font-weight: 600;
          color: #1a263b;
          line-height: 1.45;
        }

        /* Summary card */
        .dd-summary {
          padding: 1.4rem 1.5rem 1.25rem;
        }
        .dd-summary__top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 1rem;
          padding-bottom: 1.15rem;
          border-bottom: 1px solid #eef1f5;
        }
        .dd-summary__tracking {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          flex-wrap: wrap;
        }
        .dd-summary__number {
          font-size: 1.35rem;
          font-weight: 800;
          letter-spacing: -0.02em;
          color: #2963f0;
        }
        .dd-copy {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          padding: 0.2rem 0.5rem;
          border-radius: 6px;
          border: 1px solid #e0e5ed;
          background: #f8fafc;
          color: #475569;
          font-size: 0.7rem;
          font-weight: 600;
          cursor: pointer;
        }
        .dd-copy:hover {
          background: #f1f5f9;
          color: #1a263b;
        }
        .dd-summary__meta {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.4rem;
          margin-top: 0.45rem;
          font-size: 0.75rem;
          color: #64748b;
        }
        .dd-order-chip {
          padding: 0.05rem 0.4rem;
          border-radius: 5px;
          background: #eff4ff;
          color: #2963f0;
          font-weight: 700;
        }
        .dd-dot {
          color: #cbd5e1;
        }
        .dd-summary__fee {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 0.2rem;
          text-align: right;
        }
        .dd-summary__fee-label {
          margin-top: 0.45rem;
          font-size: 0.62rem;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .dd-summary__fee-value {
          font-size: 1.3rem;
          font-weight: 800;
          color: #1a263b;
          letter-spacing: -0.01em;
        }
        .dd-summary__pay {
          font-size: 0.72rem;
          font-weight: 600;
          color: #64748b;
        }

        .dd-status {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.28rem 0.7rem;
          border-radius: 9999px;
          border: 1px solid;
          font-size: 0.72rem;
          font-weight: 600;
        }
        .dd-status__dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
        }
        .dd-status--blue {
          background: #eff4ff;
          border-color: #c7d7fe;
          color: #2963f0;
        }
        .dd-status--green {
          background: #f0fdf4;
          border-color: #bbf7d0;
          color: #15803d;
        }
        .dd-status--amber {
          background: #fffbeb;
          border-color: #fde68a;
          color: #b45309;
        }
        .dd-status--red {
          background: #fef2f2;
          border-color: #fecaca;
          color: #dc2626;
        }

        .dd-summary__items {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1rem;
          padding-top: 1.1rem;
        }
        .dd-summary__item {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          min-width: 0;
        }
        .dd-summary__item-icon {
          flex-shrink: 0;
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #eff4ff;
          color: #2963f0;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dd-summary__item-value {
          margin-top: 0.15rem;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #1a263b;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* Two-column grid */
        .dd-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
          gap: 1.1rem;
          align-items: stretch;
        }
        .dd-side {
          display: flex;
          flex-direction: column;
          gap: 1.1rem;
        }
        .dd-panel {
          padding: 1.15rem 1.25rem 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 0.95rem;
        }
        .dd-panel__head {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          padding-bottom: 0.85rem;
          border-bottom: 1px solid #eef1f5;
        }
        .dd-panel__icon {
          flex-shrink: 0;
          width: 30px;
          height: 30px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dd-panel__icon--blue {
          background: #eff4ff;
          color: #2963f0;
        }
        .dd-panel__icon--green {
          background: #ecfdf3;
          color: #16a34a;
        }
        .dd-panel__icon--purple {
          background: #f5f3ff;
          color: #7c3aed;
        }
        .dd-panel__titles {
          flex: 1;
          min-width: 0;
        }
        .dd-panel__title {
          font-size: 0.875rem;
          font-weight: 700;
          color: #1a263b;
        }
        .dd-panel__subtitle {
          margin-top: 0.1rem;
          font-size: 0.72rem;
          color: #64748b;
        }
        .dd-step-chip {
          padding: 0.2rem 0.55rem;
          border-radius: 6px;
          border: 1px solid #e0e5ed;
          background: #f8fafc;
          color: #475569;
          font-size: 0.7rem;
          font-weight: 600;
          white-space: nowrap;
        }

        .dd-cancelled {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.65rem 0.85rem;
          border-radius: 10px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
          font-size: 0.8rem;
          font-weight: 600;
        }

        /* Vertical milestone timeline */
        .dd-timeline {
          list-style: none;
          margin: 0;
          padding: 0.35rem 0 0;
          display: flex;
          flex-direction: column;
        }
        .dd-step {
          display: grid;
          grid-template-columns: 22px minmax(0, 1fr) auto;
          column-gap: 0.85rem;
          align-items: start;
        }
        .dd-step__rail {
          display: flex;
          flex-direction: column;
          align-items: center;
          align-self: stretch;
        }
        .dd-step__marker {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.68rem;
          font-weight: 700;
          flex-shrink: 0;
          box-sizing: border-box;
        }
        .dd-step--done .dd-step__marker {
          background: #16a34a;
          color: #ffffff;
        }
        .dd-step--current .dd-step__marker {
          background: #2963f0;
          box-shadow: 0 0 0 4px #dbe6fe;
        }
        .dd-step--current .dd-step__marker span {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ffffff;
        }
        .dd-step--upcoming .dd-step__marker {
          background: #ffffff;
          border: 1.5px solid #cbd5e1;
          color: #94a3b8;
        }
        .dd-step__line {
          flex: 1;
          width: 2px;
          min-height: 28px;
          margin: 4px 0;
          border-radius: 2px;
          background: #e2e8f0;
        }
        .dd-step__line--done {
          background: #16a34a;
        }
        .dd-step__line--current {
          background: #2963f0;
        }
        .dd-step__body {
          padding: 0.1rem 0 1.35rem;
        }
        .dd-step:last-child .dd-step__body {
          padding-bottom: 0.25rem;
        }
        .dd-step__label {
          font-size: 0.8125rem;
          font-weight: 700;
          color: #1a263b;
        }
        .dd-step--current .dd-step__label {
          color: #2963f0;
        }
        .dd-step--upcoming .dd-step__label {
          color: #475569;
        }
        .dd-step__desc {
          margin-top: 0.2rem;
          font-size: 0.75rem;
          color: #475569;
          line-height: 1.4;
        }
        .dd-step__sub {
          margin-top: 0.15rem;
          font-size: 0.68rem;
          color: #94a3b8;
        }
        .dd-badge {
          margin-top: 0.05rem;
          padding: 0.15rem 0.5rem;
          border-radius: 9999px;
          border: 1px solid;
          font-size: 0.62rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .dd-badge--done {
          background: #f0fdf4;
          border-color: #bbf7d0;
          color: #15803d;
        }
        .dd-badge--current {
          background: #eff4ff;
          border-color: #c7d7fe;
          color: #2963f0;
        }

        /* Delivery failed (final step of a failed order) */
        .dd-step--failed .dd-step__marker {
          background: #dc2626;
          color: #ffffff;
          box-shadow: 0 0 0 4px #fee2e2;
        }
        .dd-step--failed .dd-step__label {
          color: #dc2626;
        }
        .dd-badge--failed {
          background: #fef2f2;
          border-color: #fecaca;
          color: #dc2626;
        }

        /* Courier */
        .dd-courier {
          margin-top: auto;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.8rem 0.9rem;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #f8fafc;
        }
        .dd-courier__avatar {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #2963f0;
          color: #ffffff;
          font-size: 0.72rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .dd-courier__avatar--empty {
          background: #e2e8f0;
          color: #64748b;
        }
        .dd-courier__info {
          flex: 1;
          min-width: 0;
        }
        .dd-courier__name {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.45rem;
          font-size: 0.8125rem;
          font-weight: 700;
          color: #1a263b;
        }
        .dd-courier__verified {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
          font-size: 0.66rem;
          font-weight: 600;
          color: #16a34a;
        }
        .dd-courier__meta {
          margin-top: 0.15rem;
          font-size: 0.72rem;
          color: #64748b;
        }
        .dd-courier__call {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.3rem 0.65rem;
          border-radius: 7px;
          border: 1px solid #c7d7fe;
          background: #ffffff;
          color: #2963f0;
          font-size: 0.72rem;
          font-weight: 600;
          text-decoration: none;
        }
        .dd-courier__call:hover {
          background: #eff4ff;
        }

        /* Address and branch side by side */
        .dd-place {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem;
        }

        /* Contact and spec boxes */
        .dd-contact,
        .dd-specs {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.75rem;
        }
        .dd-contact {
          padding: 0.75rem 0.85rem;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #f8fafc;
        }
        .dd-spec {
          padding: 0.75rem 0.85rem;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #f8fafc;
        }
        .dd-contact__value {
          margin-top: 0.3rem;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #1a263b;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }
        .dd-spec__size {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }
        .dd-spec__size .dd-contact__value {
          margin-top: 0.3rem;
        }
        .dd-size-pill {
          margin-top: 0.3rem;
          padding: 0.1rem 0.45rem;
          border-radius: 5px;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          color: #7c3aed;
          font-size: 0.66rem;
          font-weight: 700;
        }

        .dd-spin {
          animation: dd-spin 1s linear infinite;
        }
        @keyframes dd-spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 960px) {
          .dd-grid {
            grid-template-columns: 1fr;
          }
          .dd-summary__items {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 640px) {
          .dd-page {
            padding: 1.25rem 1rem 2rem;
          }
          .dd-summary__fee {
            align-items: flex-start;
            text-align: left;
          }
          .dd-summary__items,
          .dd-place,
          .dd-contact,
          .dd-specs {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
