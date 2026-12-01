'use client';

import { useState } from 'react';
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
  Send,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

export default function MerchantAccountSettingsPage() {
  const { data: account, isLoading, error: fetchError } = useAccountDetails();
  const deactivateMutation = useDeactivateAccount();
  const resendMutation = useResendVerification();

  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
      <div className="max-w-4xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <Loader2 className="h-7 w-7 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">Loading account settings…</p>
          <p className="text-xs text-slate-500 mt-1">
            Fetching account status and security metadata
          </p>
        </div>
      </div>
    );
  }

  if (fetchError || !account) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 shadow-xs">
          <div className="flex items-center gap-3 text-rose-700">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Failed to load account details
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">{getApiErrorMessage(fetchError)}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dispatcher-overview max-w-4xl mx-auto">
      {/* Page Header */}
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <h1 className="dispatcher-overview__title">Account Settings &amp; Lifecycle</h1>
          <p className="dispatcher-overview__subtitle">
            View your account identity status, manage email verification, password security, and
            lifecycle controls.
          </p>
        </div>

        <div className="dispatcher-overview__actions">
          <Link href="/merchant/profile" className="dispatcher-overview__refresh-btn">
            <User size={15} aria-hidden="true" />
            <span>User Profile</span>
          </Link>
        </div>
      </header>

      {/* Notification Banner */}
      {notification && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3.5 text-sm font-medium flex items-center gap-2.5 border ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Account Status & Identity Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Account Status &amp; Identity</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live status of your SwiftDrop authentication profile ({account.email})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Status */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Account Status
            </span>
            <div className="mt-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  account.accountStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {account.accountStatus}
              </span>
            </div>
          </div>

          {/* Email Verification */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Email Verification
            </span>
            <div className="mt-2">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  account.emailVerified
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {account.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}
              </span>
            </div>
          </div>

          {/* Registration Date */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Registration Date
            </span>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mt-2">
              <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
              <span>
                {new Date(account.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Last Password Change */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Last Password Change
            </span>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mt-2">
              <KeyRound className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>
                {account.passwordChangedAt
                  ? new Date(account.passwordChangedAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'Never changed'}
              </span>
            </div>
          </div>
        </div>

        {/* Email verification action banner */}
        {!account.emailVerified && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-900">
                  Your email address ({account.email}) is not yet verified
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Verify your email to ensure uninterrupted delivery and security notifications.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResend}
              disabled={resendMutation.isPending}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{resendMutation.isPending ? 'Sending…' : 'Resend Verification'}</span>
            </button>
          </div>
        )}
      </section>

      {/* Password & Security Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Password &amp; Security</h2>
            <p className="text-xs text-slate-500 mt-1">
              Update your account password and review authentication security policies.
            </p>
          </div>
        </div>
        <Link href="/settings/security" className="merchant-primary-btn shrink-0">
          <KeyRound size={15} aria-hidden="true" />
          <span>Manage Security</span>
        </Link>
      </section>

      {/* Danger Zone: Account Deactivation */}
      <section className="bg-white border border-rose-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-rose-900">Danger Zone: Account Deactivation</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Deactivating your account will instantly revoke all active sessions, invalidate
              refresh tokens, and suspend platform access. Your account state will be marked as{' '}
              <strong className="text-slate-900">DEACTIVATED</strong>. To reactivate later, contact
              SwiftDrop Support.
            </p>
          </div>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDeactivateModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Deactivate My Account</span>
          </button>
        </div>
      </section>

      {/* Deactivation Confirmation Modal */}
      {showDeactivateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-modal-title"
        >
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3 id="deactivate-modal-title" className="text-base font-bold text-slate-900">
                  Confirm Deactivation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDeactivateModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to deactivate your SwiftDrop account? You will be logged out
              immediately across all devices.
            </p>

            <div>
              <label
                htmlFor="confirm-deactivate"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Type <strong className="text-rose-600">deactivate</strong> to confirm:
              </label>
              <input
                id="confirm-deactivate"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="deactivate"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDeactivateModal(false)}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeactivate}
                disabled={confirmText.toLowerCase() !== 'deactivate' || deactivateMutation.isPending}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-200 disabled:text-rose-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {deactivateMutation.isPending ? 'Deactivating…' : 'Confirm Deactivation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
