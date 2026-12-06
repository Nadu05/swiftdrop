'use client';

import { useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Package,
  Scale,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PublicTrackingResponse } from '@/types/order.types';
import {
  completedStepTime,
  isDeliveryFailedStatus,
  latestEventPerStage,
  milestonesForStatus,
  resolveMilestoneStageIndex,
} from '@/lib/delivery-milestones';

/**
 * Tracking result for visitors who are not signed in (home page "Track" box).
 * The delivery summary card on top, the Delivery Milestones panel below it.
 * Markup and styles mirror the booking Delivery Details page (src/app/bookings/[id]/page.tsx),
 * fed by the public tracking API, which carries no contact details.
 */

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

function statusTone(status: string) {
  if (status === 'CANCELLED') return 'red';
  if (status === 'DELIVERY_FAILED') return 'amber';
  if (status === 'DELIVERED') return 'green';
  return 'blue';
}

export default function PublicTrackingView({ data }: { data: PublicTrackingResponse }) {
  const [copied, setCopied] = useState(false);

  const status = (data.status || '').toUpperCase();
  const isCancelled = status === 'CANCELLED';
  const isDelivered = status === 'DELIVERED';
  const isFailed = isDeliveryFailedStatus(status);
  const milestones = milestonesForStatus(status);
  const currentStatusIndex = resolveMilestoneStageIndex(status);
  const stageEvents = latestEventPerStage(data.events, status);
  const currency = data.currency || 'LKR';

  const handleCopy = () => {
    if (data.trackingNumber) {
      navigator.clipboard.writeText(data.trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const summaryItems: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: Building2, label: 'Branch Operations', value: data.branch || 'Not assigned yet' },
    { icon: Package, label: 'Parcel Category', value: data.parcelCategory || 'Standard Parcel' },
    { icon: Scale, label: 'Weight', value: data.weightKg ? `${data.weightKg} kg` : '—' },
    { icon: User, label: 'Assigned Courier', value: data.courierName || 'Not assigned yet' },
  ];

  return (
    <div className="pt-grid">
      {/* Delivery summary card (same as the top card of the Delivery Details page) */}
      <div className="dd-card dd-summary">
        <div className="dd-summary__top">
          <div className="dd-summary__id">
            <div className="dd-summary__tracking">
              <span className="dd-summary__number">{data.trackingNumber}</span>
              <button type="button" onClick={handleCopy} className="dd-copy">
                {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="dd-summary__meta">
              {data.orderId !== undefined && data.orderId !== null && (
                <>
                  <span>Order ID:</span>
                  <span className="dd-order-chip">#{data.orderId}</span>
                </>
              )}
              {data.createdAt && (
                <>
                  {data.orderId !== undefined && data.orderId !== null && <span className="dd-dot">·</span>}
                  <span>Booked on {formatDateTime(data.createdAt)}</span>
                </>
              )}
            </div>
          </div>

          <div className="dd-summary__fee">
            <span className={`dd-status dd-status--${statusTone(status)}`}>
              <span className="dd-status__dot" />
              {data.statusLabel || data.status}
            </span>
            <span className="dd-summary__fee-label">Total Delivery Fee</span>
            <span className="dd-summary__fee-value">{formatFee(currency, data.deliveryFee)}</span>
            <span className="dd-summary__pay">{data.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid'}</span>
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

      {/* Delivery milestones (same as the Delivery Details page) */}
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
            {isCancelled ? 'Cancelled' : `Step ${currentStatusIndex + 1} of ${milestones.length}`}
          </span>
        </div>

        {isCancelled && (
          <div className="dd-cancelled">
            <XCircle size={15} /> This order was cancelled and will not be delivered.
          </div>
        )}

        <ol className="dd-timeline">
          {milestones.map((milestone, idx) => {
            const isDone = !isCancelled && (idx < currentStatusIndex || (isDelivered && idx === currentStatusIndex));
            const isFailedStep = isFailed && idx === currentStatusIndex;
            const isCurrent = !isCancelled && !isDone && !isFailedStep && idx === currentStatusIndex;
            const state = isDone ? 'done' : isFailedStep ? 'failed' : isCurrent ? 'current' : 'upcoming';
            const nextReached = !isCancelled && idx < currentStatusIndex;
            const event = stageEvents.get(idx);
            // A completed step with no event of its own shows when it was passed (next recorded step's time).
            const doneTime =
              !event && isDone
                ? completedStepTime(idx, currentStatusIndex, stageEvents, data.updatedAt || data.createdAt)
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
                  {idx < milestones.length - 1 && (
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
      </div>

      {/* Same rules as the Delivery Details page (.dd-*), plus the stacked layout (.pt-*) */}
      <style jsx global>{`
        .pt-grid {
          display: flex;
          flex-direction: column;
          gap: 1.1rem;
        }

        .dd-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          box-sizing: border-box;
        }
        .dd-label {
          font-size: 0.66rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .dd-copy:focus-visible {
          outline: 2px solid #2963f0;
          outline-offset: 2px;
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

        /* Milestones panel */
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

        /* Same breakpoints as the Delivery Details page */
        @media (max-width: 960px) {
          .dd-summary__items {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 640px) {
          .dd-summary__fee {
            align-items: flex-start;
            text-align: left;
          }
          .dd-summary__items {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
