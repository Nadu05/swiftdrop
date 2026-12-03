'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Clock,
  ClipboardList,
  Store,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Search,
} from 'lucide-react';
import MerchantApprovalTable from '@/components/dispatcher/merchant-approvals/MerchantApprovalTable';
import RegisteredMerchantsTable from '@/components/dispatcher/merchant-approvals/RegisteredMerchantsTable';
import {
  getMerchantApplications,
  getMerchantApprovalSummaryMetrics,
  getRegisteredMerchants,
} from '@/components/dispatcher/merchant-approvals/merchantApprovalApi';
import type {
  MerchantApplication,
  MerchantApprovalSummaryMetrics,
  MerchantApprovalFilterState,
  MerchantApplicationStatus,
  MerchantBusinessCategory,
} from '@/components/dispatcher/merchant-approvals/types';
import { AdminGuard } from '@/components/auth/RoleGuard';

function OrganizationMerchantManagementContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'directory' ? 'directory' : 'approvals';

  const [activeTab, setActiveTab] = useState<'approvals' | 'directory'>(initialTab);

  const [applications, setApplications] = useState<MerchantApplication[]>([]);
  const [metrics, setMetrics] = useState<MerchantApprovalSummaryMetrics>({
    pendingReview: 0,
    awaitingMerchant: 0,
    approvedThisMonth: 0,
    rejectedThisMonth: 0,
    totalSubmissions: 0,
  });

  const [filters, setFilters] = useState<MerchantApprovalFilterState>({
    searchTerm: '',
    status: 'ALL',
    category: 'ALL',
    sortOrder: 'newest',
  });

  const [registeredMerchants, setRegisteredMerchants] = useState<MerchantApplication[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [loadedApps, loadedMetrics, loadedRegistered] = await Promise.all([
        getMerchantApplications(filters),
        getMerchantApprovalSummaryMetrics(),
        getRegisteredMerchants(),
      ]);

      setApplications(loadedApps);
      setMetrics(loadedMetrics);
      setRegisteredMerchants(loadedRegistered);
    } catch (err: any) {
      console.error('Failed to load merchant data:', err);
      setError(err?.message || 'Unable to load merchant information from Organization Service.');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summaryCards = [
    {
      id: 'pending-review',
      title: 'Pending Review',
      value: metrics.pendingReview,
      description: 'Awaiting initial verification',
      icon: Clock,
      iconVariant: 'blue',
    },
    {
      id: 'awaiting-merchant',
      title: 'Awaiting Merchant',
      value: metrics.awaitingMerchant,
      description: 'Corrections requested from applicant',
      icon: AlertCircle,
      iconVariant: 'indigo',
    },
    {
      id: 'approved-month',
      title: 'Approved This Month',
      value: metrics.approvedThisMonth,
      description: 'Onboarded partner businesses',
      icon: CheckCircle2,
      iconVariant: 'green',
    },
    {
      id: 'rejected-month',
      title: 'Rejected This Month',
      value: metrics.rejectedThisMonth,
      description: 'Ineligible or compliance-rejected submissions',
      icon: XCircle,
      iconVariant: 'slate',
    },
  ] as const;

  const controlStyle: React.CSSProperties = {
    height: '36px',
    padding: '0 0.7rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '0.8rem',
    fontWeight: 500,
    outline: 'none',
    cursor: 'pointer',
  };

  return (
    <div className="org-page">
      <header className="org-page-header">
        <div className="org-page-header__titles">
          <p className="org-page-header__eyebrow">Admin / Merchant Approvals</p>
          <h1 className="org-page-header__title">Merchant Approvals &amp; Onboarding</h1>
        </div>
      </header>

      <div className="org-tabs" role="tablist" aria-label="Merchant approval sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'approvals'}
          className={`org-tabs__pill${activeTab === 'approvals' ? ' org-tabs__pill--active' : ''}`}
          onClick={() => setActiveTab('approvals')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <ClipboardList size={14} aria-hidden="true" />
            <span>Approval Queue</span>
            {metrics.pendingReview > 0 && (
              <span className="org-filters__status-count">{metrics.pendingReview}</span>
            )}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'directory'}
          className={`org-tabs__pill${activeTab === 'directory' ? ' org-tabs__pill--active' : ''}`}
          onClick={() => setActiveTab('directory')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <Store size={14} aria-hidden="true" />
            <span>Registered Directory</span>
            <span className="org-filters__status-count">{registeredMerchants.length}</span>
          </span>
        </button>
      </div>

      {activeTab === 'approvals' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section className="org-summary-grid" aria-label="Merchant Approval Queue Metrics">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <article key={card.id} className="org-summary-card">
                  <div className="org-summary-card__top">
                    <div className="org-summary-card__info">
                      <span className="org-summary-card__title">{card.title}</span>
                      <div className="org-summary-card__value">
                        {isLoading ? '—' : card.value}
                      </div>
                    </div>

                    <div
                      className={`org-summary-card__icon org-summary-card__icon--${card.iconVariant}`}
                      aria-hidden="true"
                    >
                      <Icon size={20} strokeWidth={2.1} />
                    </div>
                  </div>

                  <div className="org-summary-card__bottom">
                    <span className="org-summary-card__desc">{card.description}</span>
                  </div>
                </article>
              );
            })}
          </section>

          <MerchantApprovalTable
            applications={applications}
            isLoading={isLoading}
            error={error}
            headerControls={
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.55rem',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  <Search
                    size={14}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: '0.65rem',
                      color: '#64748b',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    id="merchant-search-input"
                    type="search"
                    aria-label="Search merchant applications"
                    placeholder="Search business, ID, or BRN..."
                    value={filters.searchTerm}
                    onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
                    disabled={isLoading}
                    style={{
                      ...controlStyle,
                      paddingLeft: '2rem',
                      width: '220px',
                      cursor: 'text',
                      fontWeight: 400,
                    }}
                  />
                </div>

                <select
                  id="merchant-status-select"
                  aria-label="Filter by application status"
                  value={filters.status}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      status: e.target.value as 'ALL' | MerchantApplicationStatus,
                    })
                  }
                  disabled={isLoading}
                  style={controlStyle}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending Review</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>

                <select
                  id="merchant-category-select"
                  aria-label="Filter by business category"
                  value={filters.category}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      category: e.target.value as 'ALL' | MerchantBusinessCategory,
                    })
                  }
                  disabled={isLoading}
                  style={controlStyle}
                >
                  <option value="ALL">All Categories</option>
                  <option value="GROCERY_FOOD">Grocery / Food</option>
                  <option value="PHARMACY">Pharmacy</option>
                  <option value="RETAIL">Retail</option>
                  <option value="OTHER">Other</option>
                </select>

                <select
                  id="merchant-sort-select"
                  aria-label="Sort by submission date"
                  value={filters.sortOrder}
                  onChange={(e) =>
                    setFilters({
                      ...filters,
                      sortOrder: e.target.value as 'newest' | 'oldest',
                    })
                  }
                  disabled={isLoading}
                  style={controlStyle}
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
            }
          />
        </div>
      ) : (
        <RegisteredMerchantsTable
          merchants={registeredMerchants}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

export default function OrganizationMerchantManagementPage() {
  return (
    <AdminGuard>
      <Suspense
        fallback={
          <div className="org-page" style={{ color: '#64748b' }}>
            Loading Head Office merchant approvals...
          </div>
        }
      >
        <OrganizationMerchantManagementContent />
      </Suspense>
    </AdminGuard>
  );
}
