'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAccountDetails, useDeactivateAccount } from '@/hooks/api/use-user';
import { useResendVerification } from '@/hooks/api/use-password';
import { getApiErrorMessage } from '@/api/services/auth.api';
import {
  UserCheck,
  Mail,
  ShieldAlert,
  Calendar,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Send,
  AlertCircle,
  X,
} from 'lucide-react';

export default function AccountSettingsPage() {
  const { data: account, isLoading, error: fetchError } = useAccountDetails();
  const deactivateMutation = useDeactivateAccount();
  const resendMutation = useResendVerification();

  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleResend = async () => {
    setNotification(null);
    try {
      const res = await resendMutation.mutateAsync();
      setNotification({ type: 'success', text: res.message || 'Verification link sent to your email.' });
    } catch (err) {
      setNotification({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const handleDeactivate = async () => {
    if (confirmText.toLowerCase() !== 'deactivate') return;
    try {
      await deactivateMutation.mutateAsync();
    } catch (err) {
      setNotification({ type: 'error', text: getApiErrorMessage(err) });
      setShowDeactivateModal(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <Loader2 size={32} color="#3b82f6" className="animate-spin" />
      </div>
    );
  }

  if (fetchError || !account) {
    return (
      <div style={{ maxWidth: '600px', margin: '2rem auto', padding: '1.5rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#dc2626' }}>
          <AlertCircle size={20} />
          <h3 style={{ fontWeight: 600 }}>Failed to load account details</h3>
        </div>
        <p style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#64748b' }}>
          {getApiErrorMessage(fetchError)}
        </p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Title */}
      <div>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
          Account Settings & Lifecycle
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>
          View your account identity status, manage verification, and lifecycle controls
        </p>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div
          role="alert"
          style={{
            padding: '0.85rem 1.25rem',
            borderRadius: '10px',
            background: notification.type === 'success' ? '#ecfdf5' : '#fef2f2',
            border: `1px solid ${notification.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
            color: notification.type === 'success' ? '#047857' : '#b91c1c',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
          }}
        >
          {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Account Status Card */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e5eaf0',
          borderRadius: '14px',
          padding: '1.75rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
        }}
      >
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111827' }}>
          Account Status & Identity
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          {/* Status */}
          <div style={infoBoxStyle}>
            <span style={infoLabelStyle}>ACCOUNT STATUS</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  fontWeight: 700,
                  background: account.accountStatus === 'ACTIVE' ? '#ecfdf5' : '#fef2f2',
                  color: account.accountStatus === 'ACTIVE' ? '#059669' : '#dc2626',
                  border: `1px solid ${account.accountStatus === 'ACTIVE' ? '#a7f3d0' : '#fecaca'}`,
                }}
              >
                {account.accountStatus}
              </span>
            </div>
          </div>

          {/* Verification */}
          <div style={infoBoxStyle}>
            <span style={infoLabelStyle}>EMAIL VERIFICATION</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  fontWeight: 700,
                  background: account.emailVerified ? '#ecfdf5' : '#fffbeb',
                  color: account.emailVerified ? '#059669' : '#d97706',
                  border: `1px solid ${account.emailVerified ? '#a7f3d0' : '#fde68a'}`,
                }}
              >
                {account.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}
              </span>
            </div>
          </div>

          {/* Created Date */}
          <div style={infoBoxStyle}>
            <span style={infoLabelStyle}>REGISTRATION DATE</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#1e293b', fontSize: '0.85rem', fontWeight: 500, marginTop: '0.35rem' }}>
              <Calendar size={14} color="#2563eb" />
              <span>{new Date(account.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
            </div>
          </div>

          {/* Password Changed Date */}
          <div style={infoBoxStyle}>
            <span style={infoLabelStyle}>LAST PASSWORD CHANGE</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#1e293b', fontSize: '0.85rem', fontWeight: 500, marginTop: '0.35rem' }}>
              <KeyRound size={14} color="#7c3aed" />
              <span>
                {account.passwordChangedAt
                  ? new Date(account.passwordChangedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                  : 'Never changed'}
              </span>
            </div>
          </div>
        </div>

        {/* Email verification action banner */}
        {!account.emailVerified && (
          <div
            style={{
              padding: '1rem',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <AlertTriangle size={20} color="#d97706" />
              <div>
                <p style={{ fontSize: '0.875rem', fontWeight: 600, color: '#92400e' }}>
                  Your email address ({account.email}) is not yet verified
                </p>
                <p style={{ fontSize: '0.75rem', color: '#78350f' }}>
                  Verify your email to ensure uninterrupted account security notifications.
                </p>
              </div>
            </div>
            <button
              onClick={handleResend}
              disabled={resendMutation.isPending}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.5rem 1rem',
                background: '#fef3c7',
                border: '1px solid #fcd34d',
                borderRadius: '8px',
                color: '#92400e',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: resendMutation.isPending ? 'not-allowed' : 'pointer',
              }}
            >
              <Send size={14} />
              <span>{resendMutation.isPending ? 'Sending...' : 'Resend Verification'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Security Quick Link Card */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e5eaf0',
          borderRadius: '14px',
          padding: '1.75rem',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#111827' }}>
            Password & Security
          </h3>
          <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.2rem' }}>
            Update your account password and review authentication security policies
          </p>
        </div>
        <Link
          href="/settings/security"
          style={{
            padding: '0.6rem 1.2rem',
            background: '#2563eb',
            color: '#fff',
            borderRadius: '8px',
            fontSize: '0.85rem',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          Manage Security
        </Link>
      </div>

      {/* Danger Zone: Account Deactivation */}
      <div
        style={{
          background: '#fff5f5',
          border: '1px solid #fecaca',
          borderRadius: '14px',
          padding: '1.75rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#dc2626' }}>
          <ShieldAlert size={20} />
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Danger Zone: Account Deactivation</h3>
        </div>
        <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>
          Deactivating your account will instantly revoke all active sessions, invalidate refresh tokens, and suspend
          platform access. Your account state will be marked as DEACTIVATED. To reactivate later, contact SwiftDrop Support.
        </p>

        <div>
          <button
            onClick={() => setShowDeactivateModal(true)}
            style={{
              padding: '0.6rem 1.25rem',
              background: '#ffffff',
              border: '1px solid #fca5a5',
              borderRadius: '8px',
              color: '#dc2626',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            Deactivate My Account
          </button>
        </div>
      </div>

      {/* Deactivation Confirmation Modal */}
      {showDeactivateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem',
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              width: '100%',
              background: '#ffffff',
              border: '1px solid #e5eaf0',
              borderRadius: '14px',
              padding: '1.75rem',
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.18)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#dc2626' }}>
                <AlertTriangle size={22} />
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Confirm Deactivation</h4>
              </div>
              <button
                onClick={() => setShowDeactivateModal(false)}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.5 }}>
              Are you sure you want to deactivate your SwiftDrop account? You will be logged out immediately across all devices.
            </p>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#475569', marginBottom: '0.4rem' }}>
                Type <strong style={{ color: '#dc2626' }}>deactivate</strong> to confirm:
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="deactivate"
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  color: '#111827',
                  fontSize: '0.875rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                onClick={() => setShowDeactivateModal(false)}
                style={{
                  padding: '0.6rem 1rem',
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  color: '#334155',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeactivate}
                disabled={confirmText.toLowerCase() !== 'deactivate' || deactivateMutation.isPending}
                style={{
                  padding: '0.6rem 1.25rem',
                  background: confirmText.toLowerCase() === 'deactivate' ? '#dc2626' : '#fca5a5',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: confirmText.toLowerCase() === 'deactivate' ? 'pointer' : 'not-allowed',
                }}
              >
                {deactivateMutation.isPending ? 'Deactivating...' : 'Confirm Deactivation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────

const infoBoxStyle: React.CSSProperties = {
  padding: '0.85rem 1rem',
  background: '#f8fafc',
  borderRadius: '10px',
  border: '1px solid #e5eaf0',
};

const infoLabelStyle: React.CSSProperties = {
  fontSize: '0.68rem',
  fontWeight: 700,
  color: '#64748b',
  letterSpacing: '0.05em',
  display: 'block',
};

