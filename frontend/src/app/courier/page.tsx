'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Star,
  Wallet,
} from 'lucide-react';
import AssignedJobCard from '@/components/courier/AssignedJobCard';
import AvailabilityToggle from '@/components/courier/AvailabilityToggle';
import {
  EmptyState,
  ErrorState,
  JobStatusBadge,
  LoadingState,
  StatCard,
  VehicleIcon,
  formatLkr,
  formatTime,
} from '@/components/courier/CourierUI';
import { isActiveJob, isToday, useCourierData } from '@/hooks/api/use-courier';

export default function CourierDashboardPage() {
  const { profile, setProfile, jobs, replaceJob, loading, error, reload } = useCourierData();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [todayLabel] = useState(() =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date())
  );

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
  const assignedDeliveriesCount = newJobs.length + activeJobs.length;

  const pendingPickupsCount = useMemo(
    () =>
      jobs.filter(
        (j) =>
          (j.taskType === 'PICKUP' || j.status === 'ASSIGNED') &&
          (j.status === 'ASSIGNED' || isActiveJob(j))
      ).length,
    [jobs]
  );

  const completedDeliveries = useMemo(
    () => jobs.filter((j) => j.status === 'DELIVERED'),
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

  const earningsToday = useMemo(
    () => deliveredToday.reduce((sum, j) => sum + j.payoutLkr, 0),
    [deliveredToday]
  );

  if (loading && !profile) return <LoadingState text="Loading courier dashboard…" />;
  if (error || !profile)
    return (
      <ErrorState
        message={error ?? 'Could not load your courier dashboard from Dispatch Service.'}
        onRetry={reload}
      />
    );

  const online = profile.status !== 'OFFLINE';
  const maxCapacity = profile.maxCapacity || 1;
  const capacityPct = Math.min(100, Math.round((activeJobs.length / maxCapacity) * 100));
  const hasPlate = Boolean(profile.vehiclePlate && profile.vehiclePlate !== '—');
  const deliveryWord = deliveredToday.length === 1 ? 'delivery' : 'deliveries';

  return (
    <div className="cr-dashboard">
      {/* Header */}
      <header className="cr-header">
        <div className="cr-header__identity">
          <div className="cr-header__title-row">
            <h1 className="cr-header__title">Courier Dashboard</h1>
            <span className="cr-rating-pill" title="Courier rating">
              <Star size={12} color="#d97706" fill="#f59e0b" aria-hidden="true" />
              <span>{profile.rating.toFixed(1)}</span>
            </span>
          </div>

          <div className="cr-header__meta">
            <span>{profile.name}</span>
            <span className="cr-meta-code">{profile.courierCode}</span>
          </div>
        </div>

        <div className="cr-header__controls">
          <div className="cr-date-pill" title="Current date">
            <Calendar size={14} aria-hidden="true" />
            <span>{todayLabel}</span>
          </div>

          <button
            type="button"
            className="cr-icon-btn"
            onClick={handleManualRefresh}
            disabled={isRefreshing || loading}
            aria-label="Refresh dashboard data"
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? 'dispatcher-overview__refresh-icon--spinning' : ''}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          <AvailabilityToggle profile={profile} onChange={setProfile} />
        </div>
      </header>

      {/* Compact Operations & Capacity Bar */}
      <section className="cr-load-bar" aria-label="Vehicle and load capacity">
        <div className="cr-load-bar__left">
          <span className="cr-meta-item">
            <VehicleIcon vehicleType={profile.vehicleType} size={15} />
            <span>
              {profile.vehicleType}
              {hasPlate ? ` · ${profile.vehiclePlate}` : ''}
            </span>
          </span>

          <span className="cr-meta-item">
            <Building2 size={15} aria-hidden="true" />
            <span>{profile.branchName}</span>
          </span>
        </div>

        <div className="cr-load-bar__right">
          <span className="cr-load-bar__label">Active Load</span>
          <span className="cr-load-bar__value">
            {activeJobs.length} / {profile.maxCapacity} ({capacityPct}%)
          </span>
          <div className="cr-load-track" title={`Capacity: ${capacityPct}%`}>
            <div
              className="cr-load-fill"
              style={{
                width: `${capacityPct}%`,
                background:
                  capacityPct > 80 ? '#ef4444' : capacityPct > 50 ? '#f59e0b' : '#2563eb',
              }}
            />
          </div>
        </div>
      </section>

      {/* Primary KPI Grid (Single 4-Card Row) */}
      <section className="cr-kpi-grid" aria-label="Key courier metrics">
        <StatCard
          label="Assigned Tasks"
          value={assignedDeliveriesCount}
          hint={`${newJobs.length} new · ${activeJobs.length} in progress`}
          icon={<Package size={17} />}
        />
        <StatCard
          label="Pending Pickups"
          value={pendingPickupsCount}
          hint="Awaiting collection or drop-off"
          icon={<Clock size={17} />}
        />
        <StatCard
          label="Completed Today"
          value={deliveredToday.length}
          hint={`${completedDeliveries.length} delivered all-time`}
          icon={<CheckCircle2 size={17} />}
        />
        <StatCard
          label="Today's Earnings"
          value={formatLkr(earningsToday)}
          hint={`${deliveredToday.length} ${deliveryWord} completed today`}
          icon={<Wallet size={17} />}
        />
      </section>

      {/* Active Deliveries */}
      {activeJobs.length > 0 && (
        <section className="cr-section" aria-label="Active deliveries in progress">
          <div className="cr-section__head">
            <div className="cr-section__title-wrap">
              <h2 className="cr-section__title">In Progress</h2>
              <span className="cr-section__count">{activeJobs.length}</span>
            </div>

            <Link href="/courier/active" className="cr-section__link">
              <span>Active Route View</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="cr-job-list">
            {activeJobs.map((job) => (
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

      {/* New Assignments */}
      <section className="cr-section" aria-label="New delivery assignments">
        <div className="cr-section__head">
          <div className="cr-section__title-wrap">
            <h2 className="cr-section__title">New Assignments</h2>
            <span className="cr-section__count">{newJobs.length}</span>
          </div>

          <Link href="/courier/deliveries" className="cr-section__link">
            <span>All Deliveries ({assignedDeliveriesCount})</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        {newJobs.length === 0 ? (
          <EmptyState
            text={
              online
                ? 'No new assignments right now.'
                : 'You are offline. Switch to Available to receive new assignments.'
            }
          />
        ) : (
          <div className="cr-job-list">
            {newJobs.map((job) => (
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

      {/* Finished Today Table */}
      <section className="dispatcher-table-card" aria-label="Completed today table">
        <div className="cr-table-head">
          <div className="cr-section__title-wrap">
            <h2 className="cr-section__title">Finished Today</h2>
            <span className="cr-section__count">{finishedToday.length}</span>
          </div>

          <Link href="/courier/history" className="cr-section__link">
            <span>Job History</span>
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
                <th style={{ textAlign: 'right' }}>Payout</th>
              </tr>
            </thead>
            <tbody>
              {finishedToday.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                    No finished jobs today.
                  </td>
                </tr>
              ) : (
                finishedToday.map((job) => (
                  <tr key={job.assignmentId}>
                    <td>
                      <div className="cr-tracking-id" style={{ fontSize: '0.85rem' }}>
                        {job.trackingNumber}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {job.merchantName}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#334155' }}>
                        {job.recipient.city}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {job.recipient.address}
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.8125rem', color: '#475569' }}>
                        {formatTime(job.completedAt)}
                      </span>
                    </td>
                    <td>
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: '0.875rem',
                          color: job.status === 'DELIVERED' ? '#047857' : '#94a3b8',
                        }}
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
