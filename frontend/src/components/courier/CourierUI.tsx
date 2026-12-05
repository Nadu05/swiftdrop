import type { ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  Bike,
  Loader2,
  Navigation,
  Package,
  Truck,
} from 'lucide-react';
import type { CourierJobPriority, CourierJobStatus, CourierProfile } from '@/types/courier.types';

/* Shared UI pieces for the Courier portal. Colours live in app/courier/courier.css. */

const STATUS_LABELS: Record<CourierJobStatus, string> = {
  ASSIGNED: 'Assigned',
  ACCEPTED: 'Accepted',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
};

export function JobStatusBadge({ status }: { status: CourierJobStatus | string }) {
  const known = status in STATUS_LABELS;
  const label = known
    ? STATUS_LABELS[status as CourierJobStatus]
    : String(status).replace(/_/g, ' ');
  const modifier = known ? String(status).toLowerCase().replace('_', '-') : 'unknown';

  return (
    <span className={`cr-status cr-status--${modifier}`}>
      <span className="cr-status__dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function TaskTypeBadge({ taskType }: { taskType?: 'PICKUP' | 'DELIVERY' }) {
  const isPickup = taskType === 'PICKUP';
  return (
    <span className={`cr-task-type cr-task-type--${isPickup ? 'pickup' : 'delivery'}`}>
      {isPickup ? <ArrowDownLeft size={12} aria-hidden="true" /> : <Navigation size={12} aria-hidden="true" />}
      {isPickup ? 'Pickup' : 'Delivery'}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: CourierJobPriority | string }) {
  const isUrgent = priority === 'URGENT';
  const isHigh = priority === 'HIGH';
  const modifier = isUrgent ? 'urgent' : isHigh ? 'high' : 'normal';
  const label = isUrgent ? 'Urgent' : isHigh ? 'High priority' : 'Normal';

  return (
    <span className={`cr-priority cr-priority--${modifier}`}>
      {(isUrgent || isHigh) && <AlertTriangle size={11} aria-hidden="true" />}
      {label}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <header className="dispatcher-overview__header">
      <div className="dispatcher-overview__title-group">
        <h1 className="dispatcher-overview__title">{title}</h1>
        <p className="dispatcher-overview__subtitle">{subtitle}</p>
      </div>
      {action && <div className="dispatcher-overview__actions">{action}</div>}
    </header>
  );
}

export function VehicleIcon({
  vehicleType,
  size = 14,
}: {
  vehicleType?: CourierProfile['vehicleType'] | string;
  size?: number;
}) {
  if (vehicleType === 'Van') {
    return <Truck size={size} aria-hidden="true" />;
  }
  return <Bike size={size} aria-hidden="true" />;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  iconBg,
  iconColor,
}: {
  label: string;
  value: ReactNode;
  hint: string;
  icon: ReactNode;
  iconBg?: string;
  iconColor?: string;
}) {
  return (
    <article className="cr-kpi-card">
      <div className="cr-kpi-card__top">
        <div>
          <span className="cr-kpi-card__label">{label}</span>
          <div className="cr-kpi-card__value">{value}</div>
        </div>
        <div
          className="cr-kpi-card__icon"
          style={iconBg || iconColor ? { backgroundColor: iconBg, color: iconColor } : undefined}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
      <span className="cr-kpi-card__hint">{hint}</span>
    </article>
  );
}

export function LoadingState({ text = 'Loading…' }: { text?: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.75rem',
        padding: '2.5rem',
        background: 'var(--ds-surface, #ffffff)',
        border: '1px solid var(--ds-border, #e2e8f0)',
        borderRadius: '14px',
        color: '#64748b',
        fontSize: '0.875rem',
        fontWeight: 500,
      }}
    >
      <Loader2 size={18} className="animate-spin text-blue-600" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      className="dispatcher-reports-alert dispatcher-reports-alert--error"
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        padding: '1rem 1.25rem',
        background: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: '12px',
        color: '#991b1b',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <AlertCircle size={18} color="#dc2626" />
        <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="dispatcher-overview__refresh-btn"
          style={{ marginLeft: 'auto', padding: '0.35rem 0.75rem' }}
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '2.5rem 1.5rem',
        background: 'var(--ds-surface, #ffffff)',
        border: '1px solid var(--ds-border, #e2e8f0)',
        borderRadius: '14px',
        color: '#64748b',
      }}
    >
      <div
        style={{
          width: '42px',
          height: '42px',
          borderRadius: '12px',
          background: '#f1f5f9',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 0.75rem',
        }}
      >
        <Package size={22} />
      </div>
      <p style={{ fontSize: '0.875rem', margin: 0, fontWeight: 500 }}>{text}</p>
      {action && <div style={{ marginTop: '1rem' }}>{action}</div>}
    </div>
  );
}

export const formatLkr = (amount?: number | null) =>
  amount == null ? '—' : `LKR ${amount.toLocaleString('en-LK')}`;

/** "4.9" for a rated courier, "New" when there is no rating yet. */
export const formatRating = (rating?: number | null) => (rating == null ? 'New' : rating.toFixed(1));

export const formatTime = (iso?: string) =>
  iso ? new Intl.DateTimeFormat('en-LK', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '—';

export const formatDateTime = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat('en-LK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
    : '—';

/** Muted label + strong value pair used in detail panels. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0 }}>
      <span
        style={{
          fontSize: '0.72rem',
          color: '#64748b',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }}
      >
        {label}
      </span>
      <span style={{ fontSize: '0.875rem', color: '#0f172a', fontWeight: 500 }}>{children}</span>
    </div>
  );
}
