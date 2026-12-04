'use client';

import Link from 'next/link';
import { Bell, Building2, Shield, User } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useDispatchBranches } from '@/hooks/api/use-dispatch';

export default function DispatcherSettingsPage() {
  const user = useAuthStore((s) => s.user);
  const branchesQuery = useDispatchBranches();
  const assignedBranch =
    user?.branchId != null
      ? (branchesQuery.data || []).find((b) => b.id === user.branchId)
      : undefined;
  const assignedHubDisplay = assignedBranch
    ? `${assignedBranch.name} (${assignedBranch.code})`
    : user?.branchId
      ? `Branch #${user.branchId}`
      : 'All Active Hubs';

  return (
    <div className="dispatcher-overview">
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <h1 className="dispatcher-overview__title">Settings</h1>
        </div>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1rem',
        }}
      >
        <section className="dispatcher-card">
          <div className="dispatcher-card__header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <User size={16} color="#2563eb" aria-hidden="true" />
              <h2 className="dispatcher-card__title">Operator Profile</h2>
            </div>
          </div>
          <div style={{ padding: '1rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8125rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Name</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{user?.fullName || 'Dispatcher'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Email</span>
              <span style={{ fontWeight: 500, color: '#0f172a' }}>{user?.email || '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Roles</span>
              <span className="dispatcher-status-badge dispatcher-status-badge--info">
                {user?.roles?.join(', ') || 'DISPATCHER'}
              </span>
            </div>
            <div style={{ paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
              <Link href="/profile" className="dispatcher-action-btn-secondary">
                Manage Account Profile
              </Link>
            </div>
          </div>
        </section>

        <section className="dispatcher-card">
          <div className="dispatcher-card__header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={16} color="#2563eb" aria-hidden="true" />
              <h2 className="dispatcher-card__title">Operational Scope</h2>
            </div>
          </div>
          <div style={{ padding: '1rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8125rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Assigned Hub</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>
                {assignedHubDisplay}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Live Queue Sync</span>
              <span className="dispatcher-status-badge dispatcher-status-badge--success">
                Every 15s (Active)
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
              <span style={{ color: '#64748b' }}>Max Delivery Attempts</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>3 Attempts → Escalation</span>
            </div>
          </div>
        </section>

        <section className="dispatcher-card">
          <div className="dispatcher-card__header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Shield size={16} color="#2563eb" aria-hidden="true" />
              <h2 className="dispatcher-card__title">Security &amp; Alerts</h2>
            </div>
          </div>
          <div style={{ padding: '1rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <Link href="/settings/security" className="dispatcher-action-btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <Shield size={14} aria-hidden="true" />
              <span>Password &amp; Security Settings</span>
            </Link>
            <Link href="/dispatcher/delivery-history" className="dispatcher-action-btn-secondary" style={{ justifyContent: 'flex-start' }}>
              <Bell size={14} aria-hidden="true" />
              <span>Escalated Delivery Exceptions</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
