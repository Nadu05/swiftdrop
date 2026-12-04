'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAccountDetails, useDeactivateAccount } from '@/hooks/api/use-user';
import { useResendVerification } from '@/hooks/api/use-password';
import { getApiErrorMessage } from '@/api/services/auth.api';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

function formatSettingsDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function MerchantAccountSettingsPage() {
  const { data: account, isLoading, isFetching, error: fetchError, refetch } = useAccountDetails();
  const deactivateMutation = useDeactivateAccount();
  const resendMutation = useResendVerification();

  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const closeDeactivateModal = () => {
    setShowDeactivateModal(false);
    setConfirmText('');
  };

  useEffect(() => {
    if (!showDeactivateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deactivateMutation.isPending) {
        setShowDeactivateModal(false);
        setConfirmText('');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showDeactivateModal, deactivateMutation.isPending]);

  const handleResend = async () => {
    setNotification(null);
    try {
      const res = await resendMutation.mutateAsync();
      setNotification({
        type: 'success',
        text: res.message || 'Verification link sent to your email.',
      });
    } catch (err) {
      setNotification({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const handleDeactivate = async () => {
    if (confirmText.trim().toLowerCase() !== 'deactivate') return;
    try {
      await deactivateMutation.mutateAsync();
    } catch (err) {
      setNotification({ type: 'error', text: getApiErrorMessage(err) });
      closeDeactivateModal();
    }
  };

  if (isLoading) {
    return (
      <div className="merchant-settings-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Loading Account Settings…</h2>
          <p className="merchant-state-panel__desc">
            Fetching your authentication status, verification metadata, and lifecycle controls.
          </p>
        </div>
      </div>
    );
  }

  if (fetchError || !account) {
    return (
      <div className="merchant-settings-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">Failed to Load Account Settings</h2>
          <p className="merchant-state-panel__desc">{getApiErrorMessage(fetchError)}</p>
          <button type="button" onClick={() => refetch()} className="merchant-primary-btn">
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  const accountStatusUpper = (account.accountStatus || '').toUpperCase();
  const isConfirmValid = confirmText.trim().toLowerCase() === 'deactivate';

  return (
    <div className="merchant-settings-page">
      {/* Page Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">Account Settings &amp; Lifecycle</h1>
          <p className="merchant-page-header__subtitle">
            View your account identity status, manage email verification, password security, and
            lifecycle controls.
          </p>
        </div>

        <div className="merchant-page-header__actions">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="merchant-secondary-btn"
          >
            <RefreshCw
              size={15}
              className={isFetching ? 'animate-spin' : ''}
              aria-hidden="true"
            />
            <span>{isFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <Link href="/merchant/profile" className="merchant-secondary-btn">
            <User size={15} aria-hidden="true" />
            <span>Account Profile</span>
          </Link>
        </div>
      </header>

      {/* Notification Banner */}
      {notification && (
        <div
          role="alert"
          className={`merchant-biz-banner ${
            notification.type === 'success'
              ? 'merchant-biz-banner--success'
              : 'merchant-biz-banner--error'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Account Status & Identity Card */}
      <section className="merchant-biz-card" aria-label="Account status and identity">
        <div className="merchant-biz-card__header">
          <div className="merchant-biz-card__header-left">
            <div className="merchant-biz-card__icon merchant-biz-card__icon--blue">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="merchant-biz-card__title">Account Status &amp; Identity</h2>
              <p className="merchant-biz-card__subtitle">
                Live status of your SwiftDrop authentication profile ({account.email})
              </p>
            </div>
          </div>
        </div>

        <div className="merchant-settings-meta-grid">
          <div className="merchant-settings-meta-tile">
            <span className="merchant-settings-meta-tile__label">Account Status</span>
            <div className="mt-2">
              <span
                className={`merchant-biz-status ${
                  accountStatusUpper === 'ACTIVE'
                    ? 'merchant-biz-status--approved'
                    : 'merchant-biz-status--danger'
                }`}
              >
                {accountStatusUpper || 'UNKNOWN'}
              </span>
            </div>
          </div>

          <div className="merchant-settings-meta-tile">
            <span className="merchant-settings-meta-tile__label">Email Verification</span>
            <div className="mt-2">
              <span
                className={`merchant-biz-status ${
                  account.emailVerified
                    ? 'merchant-biz-status--approved'
                    : 'merchant-biz-status--pending'
                }`}
              >
                {account.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}
              </span>
            </div>
          </div>

          <div className="merchant-settings-meta-tile">
            <span className="merchant-settings-meta-tile__label">Registration Date</span>
            <div className="merchant-settings-meta-tile__val">
              <Calendar className="h-4 w-4 merchant-settings-meta-tile__icon--blue" />
              <span>{formatSettingsDate(account.createdAt)}</span>
            </div>
          </div>

          <div className="merchant-settings-meta-tile">
            <span className="merchant-settings-meta-tile__label">Last Password Change</span>
            <div className="merchant-settings-meta-tile__val">
              <KeyRound className="h-4 w-4 merchant-settings-meta-tile__icon--indigo" />
              <span>
                {account.passwordChangedAt
                  ? formatSettingsDate(account.passwordChangedAt)
                  : 'Never changed'}
              </span>
            </div>
          </div>
        </div>

        {/* Email verification action banner */}
        {!account.emailVerified && (
          <div className="merchant-settings-verify-banner" role="status">
            <div className="merchant-settings-verify-banner__left">
              <Mail className="h-5 w-5 merchant-settings-verify-banner__icon" />
              <div>
                <p className="merchant-settings-verify-banner__title">
                  Your email address ({account.email}) is not yet verified
                </p>
                <p className="merchant-settings-verify-banner__desc">
                  Verify your email to ensure uninterrupted delivery and security notifications.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResend}
              disabled={resendMutation.isPending}
              className="merchant-settings-amber-btn"
            >
              {resendMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Sending…</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Resend Verification</span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Password & Security Card */}
      <section className="merchant-settings-action-card" aria-label="Password and security">
        <div className="merchant-settings-action-card__left">
          <div className="merchant-biz-card__icon merchant-biz-card__icon--indigo">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="merchant-settings-action-card__title">Password &amp; Security</h2>
            <p className="merchant-settings-action-card__desc">
              Update your account password and review authentication security policies.
            </p>
          </div>
        </div>
        <Link href="/merchant/settings/security" className="merchant-primary-btn shrink-0">
          <KeyRound size={15} aria-hidden="true" />
          <span>Manage Security</span>
        </Link>
      </section>

      {/* Danger Zone: Account Deactivation */}
      <section className="merchant-settings-danger-card" aria-label="Account deactivation">
        <div className="merchant-settings-danger-card__top">
          <div className="merchant-loc-danger-icon">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2 className="merchant-settings-danger-card__title">
              Danger Zone: Account Deactivation
            </h2>
            <p className="merchant-settings-danger-card__desc">
              Deactivating your account will instantly revoke all active sessions, invalidate
              refresh tokens, and suspend platform access. Your account state will be marked as{' '}
              <strong className="text-slate-900">DEACTIVATED</strong>. To reactivate later, contact
              SwiftDrop Support.
            </p>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowDeactivateModal(true)}
            className="merchant-settings-danger-outline-btn"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Deactivate My Account</span>
          </button>
        </div>
      </section>

      {/* Deactivation Confirmation Modal */}
      {showDeactivateModal && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deactivateMutation.isPending) {
              closeDeactivateModal();
            }
          }}
        >
          <div className="merchant-biz-modal merchant-loc-modal--sm">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-loc-danger-icon">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="deactivate-modal-title" className="merchant-biz-modal__title">
                    Confirm Deactivation
                  </h3>
                  <p className="merchant-biz-modal__subtitle">
                    Immediately signs out all active sessions
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeactivateModal}
                disabled={deactivateMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="merchant-biz-modal__body">
              <p className="text-sm text-slate-600 leading-relaxed">
                Are you sure you want to deactivate your SwiftDrop account? You will be logged out
                immediately across all devices.
              </p>

              <div className="merchant-form-field">
                <label htmlFor="confirm-deactivate" className="merchant-form-label">
                  <span>
                    Type <span className="merchant-settings-danger-word">deactivate</span> to
                    confirm
                  </span>
                </label>
                <input
                  id="confirm-deactivate"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="deactivate"
                  className="merchant-form-input"
                />
              </div>

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={closeDeactivateModal}
                  disabled={deactivateMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeactivate}
                  disabled={!isConfirmValid || deactivateMutation.isPending}
                  className="merchant-loc-danger-btn"
                >
                  {deactivateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Deactivating…</span>
                    </>
                  ) : (
                    <span>Confirm Deactivation</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
