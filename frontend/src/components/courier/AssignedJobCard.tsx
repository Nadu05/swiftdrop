'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
} from 'lucide-react';
import { mapDeliveryJobDtoToCourierJob } from '@/api/services/courier.api';
import { useAcceptCourierTaskMutation } from '@/hooks/api/use-courier';
import type { CourierJob } from '@/types/courier.types';
import {
  JobStatusBadge,
  PriorityTag,
  TaskTypeBadge,
  formatLkr,
  formatTime,
} from './CourierUI';

interface AssignedJobCardProps {
  job: CourierJob;
  canAccept: boolean;
  onUpdated: (updated: CourierJob) => void;
}

export default function AssignedJobCard({ job, canAccept, onUpdated }: AssignedJobCardProps) {
  const [error, setError] = useState<string | null>(null);
  const acceptMutation = useAcceptCourierTaskMutation();

  const isPickup = job.taskType === 'PICKUP';
  const showAccept = job.status === 'ASSIGNED';
  const isEnRoute = job.status === 'ACCEPTED' || job.status === 'IN_TRANSIT';
  const attemptCount = job.attemptCount ?? 0;
  const maxAttempts = job.maxAttempts ?? 3;
  const hasPhone = Boolean(job.recipient.phone && job.recipient.phone !== '—');

  const handleAccept = async () => {
    setError(null);
    try {
      const dto = await acceptMutation.mutateAsync(job.assignmentId);
      onUpdated(mapDeliveryJobDtoToCourierJob(dto));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept task');
    }
  };

  return (
    <article className="cr-job-card">
      <div className="cr-job-card__top">
        <div className="cr-job-card__badges">
          <span className="cr-tracking-id">{job.trackingNumber}</span>
          <TaskTypeBadge taskType={job.taskType} />
          <JobStatusBadge status={job.status} />
          {job.priority !== 'NORMAL' && <PriorityTag priority={job.priority} />}
          {!isPickup && attemptCount > 0 && (
            <span className="cr-attempt-chip">
              <RotateCcw size={11} aria-hidden="true" />
              Attempt {attemptCount}/{maxAttempts}
            </span>
          )}
        </div>

        {job.payoutLkr != null && <span className="cr-payout">{formatLkr(job.payoutLkr)}</span>}
      </div>

      <div className="cr-route">
        <div className="cr-stop">
          <div className="cr-stop__marker cr-stop__marker--origin" aria-hidden="true">
            <Building2 size={14} />
          </div>
          <div className="cr-stop__body">
            <div className="cr-stop__label">
              {isPickup ? 'Collect from' : 'From'}
            </div>
            <div className="cr-stop__title">{job.merchantName}</div>
            <div className="cr-stop__address">{job.pickupAddress}</div>
          </div>
        </div>

        <div className="cr-stop">
          <div className="cr-stop__marker cr-stop__marker--dest" aria-hidden="true">
            <MapPin size={14} />
          </div>
          <div className="cr-stop__body">
            <div className="cr-stop__label">
              {isPickup ? 'Drop at' : 'Deliver to'}
            </div>
            <div className="cr-stop__title">{job.recipient.name}</div>
            <div className="cr-stop__address">
              {job.recipient.address}
              {job.recipient.city && job.recipient.city !== '—' ? `, ${job.recipient.city}` : ''}
            </div>
            {hasPhone && (
              <a href={`tel:${job.recipient.phone}`} className="cr-phone-link">
                <Phone size={11} aria-hidden="true" />
                <span>{job.recipient.phone}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="cr-job-card__footer">
        <div className="cr-job-card__meta">
          {job.assignedAt && (
            <>
              <Clock size={13} aria-hidden="true" />
              <span>Assigned {formatTime(job.assignedAt)}</span>
            </>
          )}
          {job.distanceKm > 0 && <span>{job.assignedAt ? '· ' : ''}{job.distanceKm} km</span>}
        </div>

        <div className="cr-job-card__actions">
          {showAccept && !canAccept && (
            <span className="cr-job-card__hint">Go online to accept</span>
          )}

          {showAccept && (
            <button
              type="button"
              className="cr-btn-primary"
              disabled={!canAccept || acceptMutation.isPending}
              onClick={handleAccept}
            >
              {acceptMutation.isPending ? (
                <>
                  <Loader2 size={14} className="dispatcher-overview__refresh-icon--spinning" aria-hidden="true" />
                  <span>Accepting…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>Accept</span>
                </>
              )}
            </button>
          )}

          {isEnRoute && (
            <Link
              href={`/courier/active?assignmentId=${job.assignmentId}`}
              className="cr-btn-secondary"
            >
              <Navigation size={13} aria-hidden="true" />
              <span>Continue</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="cr-job-card__error">
          {error}
        </div>
      )}
    </article>
  );
}
