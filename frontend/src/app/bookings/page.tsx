'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { getCustomerOrders } from '@/api/services/orders.api';
import DeliveriesTable from '@/components/customer/DeliveriesTable';

/** Filter tabs: every delivery, then one tab per step of the delivery lifecycle. */
const DELIVERY_TABS = [
  { key: 'ALL', label: 'ALL' },
  { key: 'CREATED', label: 'CREATED' },
  { key: 'ASSIGNED', label: 'ASSIGNED' },
  { key: 'PICKED UP', label: 'PICKED UP' },
  { key: 'IN TRANSIT', label: 'IN TRANSIT' },
  { key: 'OUT FOR DELIVERY', label: 'OUT FOR DELIVERY' },
  { key: 'DELIVERED', label: 'DELIVERED' },
  { key: 'FAILED', label: 'FAILED' },
] as const;
type DeliveryTab = (typeof DELIVERY_TABS)[number]['key'];

/** 'OUT_FOR_DELIVERY' / 'Out for Delivery' -> 'OUT FOR DELIVERY' */
function normalizeStatus(status?: string): string {
  return (status || '').replace(/_/g, ' ').trim().toUpperCase();
}

/**
 * Whether an order belongs under a filter tab
 * (ASSIGNED covers PICKUP_ASSIGNED, the "Courier Assigned" step; FAILED also covers DELIVERY_FAILED).
 */
function matchesTab(status: string | undefined, tab: DeliveryTab): boolean {
  if (tab === 'ALL') return true;
  const s = normalizeStatus(status);
  if (tab === 'ASSIGNED') return s === 'PICKUP ASSIGNED' || s === 'COURIER ASSIGNED';
  if (tab === 'FAILED') return s === 'FAILED' || s === 'DELIVERY FAILED';
  return s === tab;
}

/**
 * Member 06: SwiftDrop Customer App — Tracking and History / My Deliveries
 * Route: /bookings
 *
 * Heading, search + step filter tabs, and the paged deliveries list (DeliveriesTable),
 * loaded from the Order Service. Sidebar and top bar come from CustomerShell.
 */
export default function CustomerBookingsPage() {
  const [activeTab, setActiveTab] = useState<DeliveryTab>('ALL');
  const [historySearch, setHistorySearch] = useState<string>('');

  // The signed-in customer's orders from the Order Service (same query as the dashboard)
  const {
    data: orders = [],
    isLoading,
    error: ordersError,
    refetch,
  } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: () => getCustomerOrders(),
    retry: false,
  });
  const error = ordersError
    ? (ordersError as Error).message ||
      'We could not load your deliveries. Please check your connection and try again.'
    : null;
  const loadDeliveries = () => {
    void refetch();
  };

  // Rows for the table: the chosen step, narrowed by the search box
  const visibleOrders = orders
    .filter((o) => matchesTab(o.status, activeTab))
    .filter((o) => {
      const q = historySearch.trim().toLowerCase();
      return (
        !q ||
        o.trackingNumber?.toLowerCase().includes(q) ||
        o.pickupAddress?.toLowerCase().includes(q) ||
        o.dropoffAddress?.toLowerCase().includes(q) ||
        o.dropoffContactName?.toLowerCase().includes(q)
      );
    });

  return (
    <div className="sd-fullpage-root cust-bookings-page">
      {/* ---------------- MAIN BODY CANVAS (100% LIGHT THEME, ZERO BLUE MARGINS) ---------------- */}
      <main className="sd-fullpage-body">
        <div className="sd-content-wrapper">
          {/* PAGE HEADING */}
          <div className="sd-page-heading">
            <h2 className="sd-page-heading-title">My Bookings</h2>
            <p className="sd-page-heading-sub">
              Track every parcel you have booked and open any delivery to see its full details.
            </p>
          </div>

          {/* TABS SECTION */}
          <div className="sd-tabs-section">
            <div className="sd-card sd-search-bar">
              <Search size={17} color="#64748b" />
              <input
                type="text"
                placeholder="Search bookings..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="sd-search-input"
              />
              {historySearch && (
                <button type="button" onClick={() => setHistorySearch('')} className="sd-clear-btn">
                  Clear
                </button>
              )}
            </div>
            <div className="sd-tabs-capsule" role="tablist" aria-label="Bookings status filter">
              {DELIVERY_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`sd-tab ${activeTab === tab.key ? 'active' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* LOADING STATE */}
          {isLoading && (
            <div className="sd-card cust-list-card">
              <div className="cust-state-box" role="status">
                <div className="cust-state-box__icon">
                  <Loader2 size={22} className="animate-spin" />
                </div>
                <h3 className="cust-state-box__title">Loading your bookings...</h3>
                <p className="cust-state-box__desc">Fetching your bookings from the SwiftDrop Order Service.</p>
              </div>
            </div>
          )}

          {/* ERROR STATE */}
          {!isLoading && error && (
            <div className="sd-card cust-list-card">
              <div className="cust-state-box cust-state-box--error" role="alert">
                <div className="cust-state-box__icon cust-state-box__icon--error">
                  <AlertCircle size={22} />
                </div>
                <h3 className="cust-state-box__title">Unable to load your bookings</h3>
                <p className="cust-state-box__desc">{error}</p>
                <div className="cust-state-box__actions">
                  <button type="button" onClick={loadDeliveries} className="cust-state-box__btn">
                    <RefreshCw size={14} />
                    <span>Retry</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- CONTENT BY ACTIVE TAB ---------------- */}
          {!isLoading && !error && (
            <div className="sd-tab-content-layout">
              {/* ==============================================================
                  DELIVERIES LIST (all deliveries, or the chosen delivery step)
                 ============================================================== */}
              <div className="sd-history-layout">
                <DeliveriesTable
                  key={activeTab}
                  emptyIcon={historySearch ? 'search' : 'list'}
                  orders={visibleOrders}
                  emptyTitle={
                    historySearch
                      ? 'No matching bookings'
                      : activeTab === 'ALL'
                        ? 'No bookings yet'
                        : `No ${activeTab.toLowerCase()} bookings`
                  }
                  emptyDescription={
                    historySearch
                      ? 'Try adjusting your search query or status filter.'
                      : activeTab === 'ALL'
                        ? 'Deliveries you book will appear here.'
                        : `Bookings with the ${activeTab.toLowerCase()} status will appear here.`
                  }
                />
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ---------------- STYLES: MATCHES EXACT SWIFTDROP CUSTOMER APP LIGHT THEME ---------------- */}
      <style jsx global>{`
        /* Head Office (organization) font and sizes for this page */
        .sd-fullpage-root.cust-bookings-page {
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .cust-bookings-page .sd-page-heading {
          gap: 0.3rem;
        }

        .cust-bookings-page .sd-page-heading-title {
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }

        .cust-bookings-page .sd-page-heading-sub {
          font-size: 0.875rem;
          font-weight: 400;
          color: #64748b;
        }

        .cust-bookings-page .sd-tab {
          font-family: inherit;
          font-size: 0.75rem;
        }

        .cust-bookings-page .sd-search-input {
          font-family: inherit;
          font-size: 0.8125rem;
        }

        .cust-bookings-page .sd-card.sd-search-bar {
          border-color: #e0e5ed;
          border-radius: 10px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
        }

        /* Fullpage Root: Breaks out to touch sidebar directly with zero blue margins */
        .sd-fullpage-root {
          width: 100%;
          min-height: 100vh;
          background: #f4f7fb;
          display: flex;
          flex-direction: column;
          font-family: inherit;
        }

        /* Top Header Bar */
        .sd-fullpage-header {
          background: #0f1f38;
          color: #ffffff;
          padding: 1.5rem 2.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          width: 100%;
        }

        .sd-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1.25rem;
          max-width: 1280px;
          margin: 0 auto;
        }

        .sd-header-title {
          font-size: 1.35rem;
          font-weight: 700;
          color: #ffffff;
          letter-spacing: -0.01em;
          margin: 0;
          line-height: 1.2;
        }

        .sd-header-sub {
          font-size: 0.78rem;
          color: #8fa3bf;
          margin-top: 3px;
          font-weight: 500;
        }

        .sd-header-actions {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        /* Page heading under the top bar */
        .sd-page-heading {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          margin-bottom: 1.5rem;
        }

        .sd-page-heading-title {
          font-size: 1.625rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          color: #0f172a;
          margin: 0;
        }

        .sd-page-heading-sub {
          font-size: 0.875rem;
          color: #64748b;
          font-weight: 500;
          margin: 0;
        }

        /* Main Body Canvas */
        .sd-fullpage-body {
          flex: 1;
          padding: 2rem 2.5rem 4rem 2.5rem;
          background: #f4f7fb;
          width: 100%;
        }

        .sd-content-wrapper {
          max-width: 1280px;
          margin: 0 auto;
        }

        /* Generic Clean White Card */
        .sd-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
        }

        /* Tabs Section */
        .sd-tabs-section {
          margin-bottom: 1.5rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .sd-tabs-capsule {
          display: inline-flex;
          flex-wrap: wrap;
          max-width: 100%;
          align-items: center;
          background: #e2e8f0;
          padding: 4px;
          border-radius: 12px;
          gap: 2px;
        }

        .sd-tab {
          border: none;
          background: transparent;
          color: #64748b;
          font-size: 0.78rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 0.55rem 1rem;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .sd-tab.active {
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        }

        /* Loading & Error States */
        .sd-loading-state {
          padding: 3.5rem 2rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
        }

        .sd-loading-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
        }

        .sd-loading-sub {
          font-size: 0.8rem;
          color: #64748b;
          margin: 0;
        }

        .sd-error-state {
          padding: 1.5rem 2rem;
          background: #fef2f2;
          border-color: #fecdd3;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
        }

        .sd-error-title {
          font-size: 0.95rem;
          font-weight: 700;
          color: #991b1b;
        }

        .sd-error-sub {
          font-size: 0.825rem;
          color: #b91c1c;
          margin-top: 2px;
        }

        .sd-btn-danger {
          background: #dc2626;
          color: #ffffff;
          border: none;
          padding: 0.5rem 1rem;
          border-radius: 7px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }

        .sd-dot {
          color: #cbd5e1;
        }

        .sd-recent-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }

        .sd-card-heading {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
        }

        /* History Layout */
        .sd-history-layout {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .sd-search-bar {
          flex: 1 1 260px;
          min-width: 0;
          padding: 0.6rem 1rem;
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .sd-search-input {
          flex: 1;
          border: none;
          outline: none;
          font-size: 0.88rem;
          color: #0f172a;
          background: transparent;
        }

        .sd-clear-btn {
          background: #f1f5f9;
          border: none;
          color: #64748b;
          font-size: 0.75rem;
          padding: 0.25rem 0.6rem;
          border-radius: 4px;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
