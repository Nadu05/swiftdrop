'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema, type ChangePasswordFormValues } from '@/schema/user.schema';
import { useChangePassword } from '@/hooks/api/use-password';
import { getApiErrorMessage } from '@/api/services/auth.api';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function MerchantSecuritySettingsPage() {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const changeMutation = useChangePassword();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordValue = watch('newPassword', '');

  const rules = [
    { label: 'At least 8 characters', valid: newPasswordValue.length >= 8 },
    { label: 'At least one uppercase letter', valid: /[A-Z]/.test(newPasswordValue) },
    { label: 'At least one digit', valid: /[0-9]/.test(newPasswordValue) },
    { label: 'At least one special character', valid: /[^a-zA-Z0-9]/.test(newPasswordValue) },
  ];

  const metCount = rules.filter((r) => r.valid).length;
  const strengthTier =
    !newPasswordValue
      ? 'idle'
      : metCount <= 1
        ? 'weak'
        : metCount === 2
          ? 'fair'
          : metCount === 3
            ? 'good'
            : 'strong';
  const strengthLabel =
    strengthTier === 'idle'
      ? 'Not entered'
      : strengthTier === 'weak'
        ? 'Weak'
        : strengthTier === 'fair'
          ? 'Fair'
          : strengthTier === 'good'
            ? 'Good'
            : 'Strong';

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setFeedback(null);
    try {
      const res = await changeMutation.mutateAsync(values);
      setFeedback({
        type: 'success',
        text: res.message || 'Password changed successfully! Refresh tokens have been rotated.',
      });
      reset();
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const isPending = isSubmitting || changeMutation.isPending;

  return (
    <div className="merchant-settings-page">
      {/* Page Header */}
      <header className="merchant-create-header">
        <div className="merchant-create-header__left">
          <Link
            href="/merchant/settings"
            aria-label="Back to account settings"
            className="merchant-create-back-btn"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="merchant-create-title">Password &amp; Security</h1>
            <p className="merchant-create-subtitle">
              Update your login password and manage credential authentication security.
            </p>
          </div>
        </div>

        <div className="merchant-page-header__actions">
          <Link href="/merchant/settings" className="merchant-secondary-btn">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Settings</span>
          </Link>
        </div>
      </header>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`merchant-biz-banner ${
            feedback.type === 'success'
              ? 'merchant-biz-banner--success'
              : 'merchant-biz-banner--error'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Change Password Card */}
      <section className="merchant-biz-card" aria-label="Change password form">
        <div className="merchant-biz-card__header">
          <div className="merchant-biz-card__header-left">
            <div className="merchant-biz-card__icon merchant-biz-card__icon--blue">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="merchant-biz-card__title">Change Password</h2>
              <p className="merchant-biz-card__subtitle">
                Choose a strong password that meets all SwiftDrop security requirements
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="merchant-profile-form" noValidate>
          {/* Current Password */}
          <div className="merchant-form-field">
            <label htmlFor="currentPassword" className="merchant-form-label">
              <span>Current Password</span>
              <span className="merchant-form-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="merchant-settings-pw-wrap">
              <input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                {...register('currentPassword')}
                placeholder="Enter current password"
                aria-invalid={!!errors.currentPassword}
                className={inputCls(!!errors.currentPassword)}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                className="merchant-settings-pw-toggle"
              >
                {showCurrent ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.currentPassword && (
              <p className="merchant-form-error" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errors.currentPassword.message}</span>
              </p>
            )}
          </div>

          {/* New Password + Live Strength & Checklist */}
          <div className="merchant-form-field">
            <label htmlFor="newPassword" className="merchant-form-label">
              <span>New Password</span>
              <span className="merchant-form-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="merchant-settings-pw-wrap">
              <input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                {...register('newPassword')}
                placeholder="Enter new password"
                aria-invalid={!!errors.newPassword}
                className={inputCls(!!errors.newPassword)}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                className="merchant-settings-pw-toggle"
              >
                {showNew ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.newPassword && (
              <p className="merchant-form-error" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errors.newPassword.message}</span>
              </p>
            )}

            {/* Strength Meter & Requirements */}
            <div className="merchant-settings-strength">
              <div className="merchant-settings-strength__header">
                <span className="merchant-settings-strength__label">Password Strength</span>
                <span
                  className={`merchant-settings-strength__badge merchant-settings-strength__badge--${strengthTier}`}
                >
                  {strengthLabel}
                </span>
              </div>

              <div className="merchant-settings-strength__bars" aria-hidden="true">
                {[0, 1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className={`merchant-settings-strength__bar ${
                      newPasswordValue && idx < metCount
                        ? `merchant-settings-strength__bar--${strengthTier}`
                        : ''
                    }`}
                  />
                ))}
              </div>

              <div className="merchant-settings-rules-grid">
                {rules.map((rule) => (
                  <div
                    key={rule.label}
                    className={`merchant-settings-rule ${
                      rule.valid ? 'merchant-settings-rule--valid' : ''
                    }`}
                  >
                    {rule.valid ? (
                      <Check
                        className="h-3.5 w-3.5 merchant-settings-rule__icon--valid"
                        aria-hidden="true"
                      />
                    ) : (
                      <X
                        className="h-3.5 w-3.5 merchant-settings-rule__icon--idle"
                        aria-hidden="true"
                      />
                    )}
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Confirm New Password */}
          <div className="merchant-form-field">
            <label htmlFor="confirmPassword" className="merchant-form-label">
              <span>Confirm New Password</span>
              <span className="merchant-form-label__req" aria-hidden="true">
                *
              </span>
            </label>
            <div className="merchant-settings-pw-wrap">
              <input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                {...register('confirmPassword')}
                placeholder="Confirm new password"
                aria-invalid={!!errors.confirmPassword}
                className={inputCls(!!errors.confirmPassword)}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="merchant-settings-pw-toggle"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="merchant-form-error" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{errors.confirmPassword.message}</span>
              </p>
            )}
          </div>

          {/* Security Notice */}
          <div className="merchant-settings-info-box">
            <ShieldCheck className="h-4 w-4 shrink-0" style={{ marginTop: 2 }} aria-hidden="true" />
            <span>
              Changing your password will revoke active refresh tokens across any other browsers or
              devices for enhanced account safety.
            </span>
          </div>

          {/* Submit Row */}
          <div className="merchant-biz-modal__footer">
            <Link href="/merchant/settings" className="merchant-secondary-btn">
              Cancel
            </Link>
            <button type="submit" disabled={isPending} className="merchant-profile-save-btn">
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Updating Password…</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function inputCls(hasError: boolean): string {
  return `merchant-form-input merchant-form-input--with-toggle ${
    hasError ? 'merchant-form-input--error' : ''
  }`.trim();
}
