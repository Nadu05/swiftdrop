'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Star,
  Wallet,
} from 'lucide-react';
import AssignedJobCard from '@/components/courier/AssignedJobCard';
import BatchPickupCard from '@/components/courier/BatchPickupCard';
import AvailabilityToggle from '@/components/courier/AvailabilityToggle';
import {
  EmptyState,
  ErrorState,
  JobStatusBadge,
  LoadingState,
  StatCard,
  VehicleIcon,
  formatLkr,
  formatRating,
  formatTime,
} from '@/components/courier/CourierUI';
import { isActiveJob, isToday, useCourierData } from '@/hooks/api/use-courier';
import type { CourierJob } from '@/types/courier.types';

function loadLevel(pct: number) {
  if (pct > 80) return 'high';
  if (pct > 50) return 'medium';
  return 'low';
}

export default function CourierDashboardPage() {
  const { profile, setProfile, jobs, replaceJob, loading, error, reload } = useCourierData();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await reload();
    } finally {
      setIsRefreshing(false);
    }
  };

  const activeJobs = useMemo(() => jobs.filter(isActiveJob), [jobs]);
  const newJobs = useMemo(() => jobs.filter((j) => j.status === 'ASSIGNED'), [jobs]);
  const openJobsCount = newJobs.length + activeJobs.length;

  const { activeBatchGroups, singleActiveJobs, newBatchGroups, singleNewJobs } = useMemo(() => {
    const groupByBatch = (list: CourierJob[]) => {
      const map = new Map<string, CourierJob[]>();
      const singles: CourierJob[] = [];
      for (const job of list) {
        if (job.taskType === 'PICKUP' && job.batchCode) {
          const arr = map.get(job.batchCode) ?? [];
          arr.push(job);
          map.set(job.batchCode, arr);
        } else {
          singles.push(job);
        }
      }
      return { groups: Array.from(map.entries()), singles };
    };
    const activeGrouped = groupByBatch(activeJobs);
    const newGrouped = groupByBatch(newJobs);
    return {
      activeBatchGroups: activeGrouped.groups,
      singleActiveJobs: activeGrouped.singles,
      newBatchGroups: newGrouped.groups,
      singleNewJobs: newGrouped.singles,
    };
  }, [activeJobs, newJobs]);

  // Pickup tasks the courier still has to collect (IN_TRANSIT means it is already collected).
  const pendingPickupsCount = useMemo(
    () =>
      jobs.filter(
        (j) => j.taskType === 'PICKUP' && (j.status === 'ASSIGNED' || j.status === 'ACCEPTED')
      ).length,
    [jobs]
  );

  const finishedToday = useMemo(
    () =>
      jobs.filter(
        (j) => (j.status === 'DELIVERED' || j.status === 'FAILED') && isToday(j.completedAt)
      ),
    [jobs]
  );

  const deliveredToday = useMemo(
    () => finishedToday.filter((j) => j.status === 'DELIVERED'),
    [finishedToday]
  );

  // Only sum payouts Dispatch actually reported; null means "not available", not zero.
  const earningsToday = useMemo(() => {
    const paid = deliveredToday.filter((j) => j.payoutLkr != null);
    if (paid.length === 0) return null;
    return paid.reduce((sum, j) => sum + (j.payoutLkr ?? 0), 0);
  }, [deliveredToday]);

  if (loading && !profile) return <LoadingState text="Loading your dashboard…" />;
  if (error || !profile)
    return (
      <ErrorState
        message={error ?? 'Could not load your dashboard. Please try again.'}
        onRetry={reload}
      />
    );

  const online = profile.status !== 'OFFLINE';
  const capacityPct = profile.maxCapacity
    ? Math.min(100, Math.round((activeJobs.length / profile.maxCapacity) * 100))
    : null;
  const hasPlate = Boolean(profile.vehiclePlate && profile.vehiclePlate !== '—');
  const hasBranch = Boolean(profile.branchName && profile.branchName !== '—');

  // The profile's counters come from Dispatch's full history; the job list only holds open jobs.
  const completedTodayCount = profile.completedToday ?? deliveredToday.length;
  const lifetimeCount = profile.totalCompletedLifetime;

  return (
    <div className="cr-dashboard">
      <header className="cr-header">
        <div className="cr-header__identity">
          <div className="cr-header__title-row">
            <h1 className="cr-header__title">Dashboard</h1>
            <span
              className="cr-rating-pill"
              title={profile.rating == null ? 'No ratings yet' : 'Your rating'}
            >
              <Star size={12} className="cr-rating-pill__star" aria-hidden="true" />
              <span>{formatRating(profile.rating)}</span>
            </span>
          </div>

          <div className="cr-header__meta">
            <span>{profile.name}</span>
            <span className="cr-meta-code">{profile.courierCode}</span>
          </div>
        </div>

        <div className="cr-header__controls">
          <button
            type="button"
            className="cr-icon-btn cr-icon-btn--square"
            onClick={handleManualRefresh}
            disabled={isRefreshing || loading}
            aria-label="Refresh"
            title="Refresh"
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? 'dispatcher-overview__refresh-icon--spinning' : ''}
              aria-hidden="true"
            />
          </button>

          <AvailabilityToggle
            profile={profile}
            activeJobCount={activeJobs.length}
            onChange={setProfile}
          />
        </div>
      </header>

      <section className="cr-load-bar" aria-label="Vehicle and current load">
        <div className="cr-load-bar__left">
          <span className="cr-meta-item">
            <VehicleIcon vehicleType={profile.vehicleType} size={15} />
            <span>
              {profile.vehicleType}
              {hasPlate ? ` · ${profile.vehiclePlate}` : ''}
            </span>
          </span>

          {hasBranch && (
            <span className="cr-meta-item">
              <Building2 size={15} aria-hidden="true" />
              <span>{profile.branchName}</span>
            </span>
          )}
        </div>

        <div className="cr-load-bar__right">
          <span className="cr-load-bar__label">Current load</span>
          {capacityPct == null ? (
            <span className="cr-load-bar__value">{activeJobs.length} active</span>
          ) : (
            <>
              <span className="cr-load-bar__value">
                {activeJobs.length} / {profile.maxCapacity}
              </span>
              <div
                className="cr-load-track"
                role="progressbar"
                aria-label="Current load"
                aria-valuenow={capacityPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`cr-load-fill cr-load-fill--${loadLevel(capacityPct)}`}
                  style={{ width: `${capacityPct}%` }}
                />
              </div>
            </>
          )}
        </div>
      </section>

      <section className="cr-kpi-grid" aria-label="Today at a glance">
        <StatCard
          label="Open jobs"
          value={openJobsCount}
          hint={`${newJobs.length} new · ${activeJobs.length} in progress`}
          icon={<Package size={17} />}
        />
        <StatCard
          label="Pickups to collect"
          value={pendingPickupsCount}
          hint={pendingPickupsCount === 1 ? '1 pickup waiting' : 'Pickup tasks not yet collected'}
          icon={<Clock size={17} />}
        />
        <StatCard
          label="Completed today"
          value={completedTodayCount}
          hint={lifetimeCount != null ? `${lifetimeCount.toLocaleString()} all-time` : 'Delivered today'}
          icon={<CheckCircle2 size={17} />}
        />
        <StatCard
          label="Earned today"
          value={formatLkr(earningsToday)}
          hint={earningsToday == null ? 'Payouts not available yet' : 'From today’s deliveries'}
          icon={<Wallet size={17} />}
        />
      </section>

      {activeJobs.length > 0 && (
        <section className="cr-section" aria-labelledby="cr-in-progress-title">
          <div className="cr-section__head">
            <div className="cr-section__title-wrap">
              <h2 id="cr-in-progress-title" className="cr-section__title">In progress</h2>
              <span className="cr-section__count">{activeJobs.length}</span>
            </div>

            <Link href="/courier/active" className="cr-section__link">
              <span>Open active delivery</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="cr-job-list">
            {activeBatchGroups.map(([batchCode, groupJobs]) => (
              <BatchPickupCard
                key={batchCode}
                batchCode={batchCode}
                jobs={groupJobs}
                canAccept={online}
                onUpdated={reload}
              />
            ))}
            {singleActiveJobs.map((job) => (
              <AssignedJobCard
                key={job.assignmentId}
                job={job}
                canAccept={online}
                onUpdated={replaceJob}
              />
            ))}
          </div>
        </section>
      )}

      <section className="cr-section" aria-labelledby="cr-new-title">
        <div className="cr-section__head">
          <div className="cr-section__title-wrap">
            <h2 id="cr-new-title" className="cr-section__title">New assignments</h2>
            <span className="cr-section__count">{newJobs.length}</span>
          </div>

          <Link href="/courier/deliveries" className="cr-section__link">
            <span>All deliveries</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {newJobs.length === 0 ? (
          <EmptyState
            text={
              online
                ? 'No new assignments yet. New jobs appear here automatically.'
                : 'You are offline. Go online to receive new assignments.'
            }
          />
        ) : (
          <div className="cr-job-list">
            {newBatchGroups.map(([batchCode, groupJobs]) => (
              <BatchPickupCard
                key={batchCode}
                batchCode={batchCode}
                jobs={groupJobs}
                canAccept={online}
                onUpdated={reload}
              />
            ))}
            {singleNewJobs.map((job) => (
              <AssignedJobCard
                key={job.assignmentId}
                job={job}
                canAccept={online}
                onUpdated={replaceJob}
              />
            ))}
          </div>
        )}
      </section>

      <section className="dispatcher-table-card" aria-labelledby="cr-finished-title">
        <div className="cr-table-head">
          <div className="cr-section__title-wrap">
            <h2 id="cr-finished-title" className="cr-section__title">Finished today</h2>
            <span className="cr-section__count">{finishedToday.length}</span>
          </div>

          <Link href="/courier/history" className="cr-section__link">
            <span>History</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>

        <div className="dispatcher-table-wrapper">
          <table className="dispatcher-table">
            <thead>
              <tr>
                <th>Tracking</th>
                <th>Destination</th>
                <th>Completed</th>
                <th>Status</th>
                <th className="cr-cell--right">Payout</th>
              </tr>
            </thead>
            <tbody>
              {finishedToday.length === 0 ? (
                <tr>
                  <td colSpan={5} className="cr-table-empty">
                    Nothing finished yet today.
                  </td>
                </tr>
              ) : (
                finishedToday.map((job) => (
                  <tr key={job.assignmentId}>
                    <td>
                      <div className="cr-tracking-id cr-tracking-id--sm">{job.trackingNumber}</div>
                      <div className="cr-cell-sub">{job.merchantName}</div>
                    </td>
                    <td>
                      <div className="cr-cell-main">{job.recipient.city}</div>
                      <div className="cr-cell-sub">{job.recipient.address}</div>
                    </td>
                    <td className="cr-cell-time">{formatTime(job.completedAt)}</td>
                    <td>
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td className="cr-cell--right">
                      <span
                        className={`cr-cell-payout${job.status === 'DELIVERED' && job.payoutLkr != null ? '' : ' cr-cell-payout--none'}`}
                      >
                        {job.status === 'DELIVERED' ? formatLkr(job.payoutLkr) : '—'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
