import Link from 'next/link';
import { AlertCircle, ArrowRight, ShieldAlert, Zap } from 'lucide-react';

interface DispatchActionBarProps {
  unassignedCount?: number;
  pendingPickupsCount?: number;
  pendingExceptionsCount?: number;
}

export default function DispatchActionBar({
  unassignedCount = 0,
  pendingPickupsCount = 0,
  pendingExceptionsCount = 0,
}: DispatchActionBarProps) {
  const totalAttention = unassignedCount + pendingPickupsCount + pendingExceptionsCount;
  if (totalAttention === 0) {
    return null;
  }

  const queueCount = unassignedCount + pendingPickupsCount;

  return (
    <div className="dispatcher-action-bar" role="region" aria-label="Operational attention queue">
      <div className="dispatcher-action-bar__left">
        <div className="dispatcher-action-bar__icon-badge" aria-hidden="true">
          <AlertCircle size={17} />
        </div>
        <div>
          <h2 className="dispatcher-action-bar__title">
            {queueCount > 0 && (
              <>
                <span className="dispatcher-action-bar__count">{queueCount}</span>
                <span>
                  {unassignedCount} unassigned {unassignedCount === 1 ? 'delivery' : 'deliveries'}
                  {pendingPickupsCount > 0 &&
                    ` · ${pendingPickupsCount} pending ${pendingPickupsCount === 1 ? 'pickup' : 'pickups'}`}
                </span>
              </>
            )}
            {queueCount > 0 && pendingExceptionsCount > 0 && ' · '}
            {pendingExceptionsCount > 0 && (
              <span>
                {pendingExceptionsCount} escalated{' '}
                {pendingExceptionsCount === 1 ? 'exception' : 'exceptions'}
              </span>
            )}
          </h2>
        </div>
      </div>

      <div className="dispatcher-action-bar__actions">
        {pendingExceptionsCount > 0 && (
          <Link href="/dispatcher/delivery-history" className="dispatcher-action-btn-secondary">
            <ShieldAlert size={14} aria-hidden="true" />
            <span>Exceptions ({pendingExceptionsCount})</span>
          </Link>
        )}
        <Link href="/dispatcher/deliveries" className="dispatcher-btn-primary">
          <Zap size={14} aria-hidden="true" />
          <span>Assign Queue</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
