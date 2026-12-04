'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  MapPin,
  PackageCheck,
  Store,
} from 'lucide-react';
import {
  useAcceptCourierBatchMutation,
  usePickupCourierBatchMutation,
} from '@/hooks/api/use-courier';
import { JobStatusBadge, formatLkr } from '@/components/courier/CourierUI';
import type { CourierJob } from '@/types/courier.types';

interface BatchPickupCardProps {
  batchCode: string;
  jobs: CourierJob[];
  canAccept: boolean;
  onUpdated: () => Promise<void> | void;
}

/**
 * Grouped single-stop pickup card for a merchant bulk pickup batch.
 * Allows the assigned courier to accept all parcels in the batch at once
 * and confirm all parcels picked up in a single tap at the merchant's location.
 */
export default function BatchPickupCard({
  batchCode,
  jobs,
  canAccept,
  onUpdated,
}: BatchPickupCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const acceptBatchMutation = useAcceptCourierBatchMutation();
  const pickupBatchMutation = usePickupCourierBatchMutation();

  const first = jobs[0];
  if (!first) return null;

  const assignedJobs = jobs.filter((j) => j.status === 'ASSIGNED');
  const acceptedJobs = jobs.filter((j) => j.status === 'ACCEPTED');
  const totalWeight = jobs.reduce((sum, j) => sum + Number(j.parcel.weightKg || 0), 0);
  const totalPayout = jobs.reduce((sum, j) => sum + Number(j.payoutLkr || 0), 0);
  const hasAssigned = assignedJobs.length > 0;
  const hasAccepted = acceptedJobs.length > 0;
  const busy = acceptBatchMutation.isPending || pickupBatchMutation.isPending;

  const handleAcceptAll = async () => {
    setError(null);
    setNotice(null);
    try {
      await acceptBatchMutation.mutateAsync(batchCode);
      setNotice(`Accepted all ${assignedJobs.length} parcels in batch ${batchCode}.`);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept pickup batch');
    }
  };

  const handlePickupAll = async () => {
    setError(null);
    setNotice(null);
    try {
      const updated = await pickupBatchMutation.mutateAsync(batchCode);
      setNotice(`Confirmed pickup of all ${updated.length} parcels in batch ${batchCode}!`);
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm batch pickup');
    }
  };

  return (
    <article
      style={{
        background: '#ffffff',
        border: '1.5px solid #93c5fd',
        borderRadius: '14px',
        padding: '1.15rem 1.25rem',
        boxShadow: '0 2px 10px rgba(37, 99, 235, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.2rem 0.6rem',
                borderRadius: '999px',
                background: '#dbeafe',
                color: '#1d4ed8',
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.03em',
                textTransform: 'uppercase',
              }}
            >
              <Layers size={12} />
              <span>Merchant Batch Pickup</span>
            </span>
            <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.86rem', color: '#0f172a' }}>
              {batchCode}
            </span>
            <JobStatusBadge status={hasAssigned ? 'ASSIGNED' : 'ACCEPTED'} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#0f172a', fontWeight: 700, fontSize: '0.96rem' }}>
            <Store size={15} style={{ color: '#2563eb' }} />
            <span>{first.merchantName}</span>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.83rem' }}>
              · {jobs.length} Parcel{jobs.length === 1 ? '' : 's'} · {totalWeight.toFixed(2)} kg total
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#475569', fontSize: '0.83rem' }}>
            <MapPin size={14} style={{ color: '#2563eb', flexShrink: 0 }} />
            <span>Single Pickup Stop: {first.pickupAddress}</span>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
            Batch Pickup Payout
          </div>
          <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#059669' }}>
            {formatLkr(totalPayout)}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.55rem 0.8rem',
            borderRadius: '9px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '0.8rem',
          }}
        >
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.55rem 0.8rem',
            borderRadius: '9px',
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#047857',
            fontSize: '0.8rem',
          }}
        >
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Expandable Parcel Manifest */}
      <div
        style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: '0.7rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: '#2563eb',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>{expanded ? 'Hide Parcel List' : `View All ${jobs.length} Parcels in Batch`}</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {hasAssigned && (
              <button
                type="button"
                disabled={!canAccept || busy}
                onClick={handleAcceptAll}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  height: '38px',
                  padding: '0 1rem',
                  borderRadius: '10px',
                  border: '1px solid #1d4ed8',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                  cursor: !canAccept || busy ? 'not-allowed' : 'pointer',
                  opacity: !canAccept || busy ? 0.6 : 1,
                }}
              >
                {acceptBatchMutation.isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Accepting…</span>
                  </>
                ) : (
                  <>
                    <Check size={15} />
                    <span>Accept All {assignedJobs.length} Parcels</span>
                  </>
                )}
              </button>
            )}

            {hasAccepted && (
              <button
                type="button"
                disabled={busy}
                onClick={handlePickupAll}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  height: '38px',
                  padding: '0 1rem',
                  borderRadius: '10px',
                  border: '1px solid #047857',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: '0.83rem',
                  fontWeight: 700,
                  cursor: busy ? 'not-allowed' : 'pointer',
                  opacity: busy ? 0.6 : 1,
                }}
              >
                {pickupBatchMutation.isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Confirming Pickup…</span>
                  </>
                ) : (
                  <>
                    <PackageCheck size={15} />
                    <span>Confirm All {acceptedJobs.length} Parcels Picked Up</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {expanded && (
          <div
            style={{
              marginTop: '0.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            {jobs.map((item, idx) => (
              <div
                key={item.assignmentId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.65rem',
                  flexWrap: 'wrap',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '9px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, color: '#64748b' }}>#{idx + 1}</span>
                  <strong style={{ fontFamily: 'monospace', color: '#2563eb' }}>{item.trackingNumber}</strong>
                  <span style={{ color: '#0f172a', fontWeight: 600 }}>{item.parcel.category}</span>
                  <span style={{ color: '#64748b' }}>→ {item.recipient.name} ({item.recipient.city})</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#475569' }}>
                  <span>{item.parcel.weightKg} kg</span>
                  {item.paymentMethod === 'COD' && (
                    <span
                      style={{
                        padding: '0.1rem 0.45rem',
                        borderRadius: '6px',
                        background: '#fef3c7',
                        color: '#92400e',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    >
                      COD
                    </span>
                  )}
                  <JobStatusBadge status={item.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
