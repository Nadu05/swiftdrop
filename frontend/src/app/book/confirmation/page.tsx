'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Copy,
  Check,
  MapPin,
} from 'lucide-react';

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const [copied, setCopied] = useState(false);

  // Read authoritative data passed from order creation
  const trackingNumber = searchParams.get('trackingNumber') || 'TRK-PENDING';
  const orderId = searchParams.get('id') || '—';
  const fee = searchParams.get('fee') || '—';
  const currency = searchParams.get('currency') || 'LKR';
  const status = searchParams.get('status') || 'Created';
  const pickupAddress = searchParams.get('pickup') || '';
  const dropoffAddress = searchParams.get('dropoff') || '';
  const originBranch = searchParams.get('originBranch') || '';
  const destinationBranch = searchParams.get('destinationBranch') || '';
  const paymentMethod = searchParams.get('paymentMethod') || '';
  const paymentStatus = searchParams.get('paymentStatus') || '';
  const pickupMethod = searchParams.get('pickupMethod') || '';

  const isBranchDropoff = pickupMethod.toUpperCase() === 'BRANCH_DROPOFF';
  const isCod = paymentMethod.toUpperCase() === 'COD';
  const heroMessage = isBranchDropoff
    ? `Your delivery has been booked. Please drop off your parcel at ${originBranch || 'your origin branch'}${
        isCod ? '' : ' and pay the delivery fee there'
      } to start the delivery.`
    : `Your delivery has been booked. A courier${originBranch ? ` from ${originBranch}` : ''} will be assigned shortly to collect your parcel${
        isCod ? '' : ' - please pay the delivery fee at pickup'
      }.`;
  const paymentNote = isCod ? ' The courier will collect the payment from the recipient on delivery.' : '';

  const handleCopy = () => {
    if (trackingNumber && trackingNumber !== 'TRK-PENDING') {
      navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="sd-fullpage-root sd-confirm-page">
      {/* ---------------- EDGE-TO-EDGE TOP HEADER BAR ---------------- */}
      {/* ---------------- BODY CONTENT ---------------- */}
      <div className="sd-fullpage-body">
        <div className="sd-content-wrapper" style={{ maxWidth: '880px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Success Hero Header */}
          <div
            className="sd-card"
            style={{
              background: '#ffffff',
              borderColor: '#bbf7d0',
              padding: '2.25rem 2rem',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem',
                boxShadow: '0 6px 18px rgba(22, 163, 74, 0.25)',
              }}
            >
              <CheckCircle2 size={34} color="#ffffff" />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              <span
                style={{
                  background: '#dcfce7',
                  color: '#15803d',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  padding: '0.25rem 0.7rem',
                  borderRadius: '9999px',
                }}
              >
                Booking Confirmed
              </span>
              <span
                style={{
                  background: '#dbeafe',
                  color: '#1d4ed8',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  padding: '0.25rem 0.7rem',
                  borderRadius: '9999px',
                }}
              >
                Courier Coming Soon
              </span>
            </div>

            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em', margin: '0 0 0.5rem 0' }}>
              Booking Confirmed!
            </h2>
            <p style={{ color: '#475569', fontSize: '0.92rem', maxWidth: '580px', margin: 0, lineHeight: 1.5 }}>
              {heroMessage}
              {paymentNote}
            </p>
          </div>

          {/* Authoritative Tracking Number Card */}
          <div
            className="sd-card"
            style={{
              padding: '1.75rem 2rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.78rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
              Authoritative Tracking Number
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.9rem',
                background: '#eff6ff',
                padding: '0.75rem 1.35rem',
                borderRadius: '12px',
                border: '1px dashed #93c5fd',
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              <code style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1d4ed8', letterSpacing: '0.04em' }}>
                {trackingNumber}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy Tracking Number"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  borderRadius: '8px',
                  padding: '0.45rem 0.85rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                {copied ? (
                  <>
                    <Check size={14} color="#16a34a" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy size={14} /> Copy
                  </>
                )}
              </button>
            </div>

            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>
              Use this tracking number to follow your parcel&apos;s progress through each delivery milestone.
            </p>
          </div>

          {/* Order Summary Details Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.15rem' }}>
            <div className="sd-card" style={{ padding: '1.35rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                Order ID
              </div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>#{orderId}</div>
            </div>

            <div className="sd-card" style={{ padding: '1.35rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                Delivery Status
              </div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#15803d', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
                {status}
              </div>
            </div>

            <div className="sd-card" style={{ padding: '1.35rem' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                Delivery Fee
              </div>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#2563eb' }}>
                {currency} {fee !== '—' && !isNaN(Number(fee)) ? Number(fee).toFixed(2) : fee}
              </div>
            </div>
          </div>

          {/* Addresses Summary (if provided) */}
          {(pickupAddress || dropoffAddress) && (
            <div
              className="sd-card"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '1.5rem',
                padding: '1.5rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#2563eb', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                  <MapPin size={15} /> Pickup Address {originBranch ? `(${originBranch})` : ''}
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', lineHeight: 1.45 }}>
                  {pickupAddress || '—'}
                </div>
                {pickupMethod && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem' }}>
                    Method: {pickupMethod === 'BRANCH_DROPOFF' ? 'Branch Drop-Off' : 'Courier Pickup'}
                  </div>
                )}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#15803d', fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.45rem' }}>
                  <MapPin size={15} /> Destination Address {destinationBranch ? `(${destinationBranch})` : ''}
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', lineHeight: 1.45 }}>
                  {dropoffAddress || '—'}
                </div>
                {paymentMethod && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem' }}>
                    Payment: {paymentMethod} {paymentStatus ? `(${paymentStatus})` : ''}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Page layout: centred content column with the same padding and font as the Create Delivery page */}
      <style jsx global>{`
        .sd-confirm-page {
          width: 100%;
          min-height: calc(100vh - 56px);
          background: #f4f7fb;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
          box-sizing: border-box;
        }
        .sd-confirm-page .sd-fullpage-body {
          width: 100%;
          padding: 2rem 2.5rem 4rem;
          box-sizing: border-box;
        }
        .sd-confirm-page .sd-content-wrapper {
          width: 100%;
          margin: 0 auto;
        }
        .sd-confirm-page button,
        .sd-confirm-page a {
          font-family: inherit;
        }
        @media (max-width: 992px) {
          .sd-confirm-page .sd-fullpage-body {
            padding: 1.5rem 1.5rem 3rem;
          }
        }
        @media (max-width: 640px) {
          .sd-confirm-page .sd-fullpage-body {
            padding: 1rem 1rem 2rem;
          }
        }
      `}</style>
    </div>
  );
}

export default function BookingConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b' }}>
          Loading confirmation details...
        </div>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}
