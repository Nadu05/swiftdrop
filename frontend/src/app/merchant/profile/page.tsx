'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, type UpdateProfileFormValues } from '@/schema/user.schema';
import { useUserProfile, useUpdateProfile } from '@/hooks/api/use-user';
import { getApiErrorMessage } from '@/api/services/auth.api';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

function formatMemberDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function MerchantUserProfilePage() {
  const { data: profile, isLoading, isFetching, error: fetchError, refetch } = useUserProfile();
  const updateMutation = useUpdateProfile();

  const [copiedUserId, setCopiedUserId] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: '',
      phone: '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        fullName: profile.fullName || '',
        phone: profile.phone || '',
      });
    }
  }, [profile, reset]);

  const onSubmit = async (values: UpdateProfileFormValues) => {
    setStatusMessage(null);
    try {
      await updateMutation.mutateAsync(values);
      setStatusMessage({ type: 'success', text: 'Profile updated successfully!' });
      setTimeout(() => setStatusMessage(null), 4000);
    } catch (err) {
      setStatusMessage({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const handleDiscardChanges = () => {
    if (!profile) return;
    setStatusMessage(null);
    reset({
      fullName: profile.fullName || '',
      phone: profile.phone || '',
    });
  };

  const handleCopyUserId = async (userId: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(userId);
      setCopiedUserId(true);
      setTimeout(() => setCopiedUserId(false), 1800);
    } catch {
      // Ignore clipboard failures without showing false confirmation
    }
  };

  if (isLoading) {
    return (
      <div className="merchant-profile-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Loading Account Profile…</h2>
          <p className="merchant-state-panel__desc">
            Fetching your account identity, contact phone, and assigned platform roles from
            Identity Service.
          </p>
        </div>
      </div>
    );
  }

  if (fetchError || !profile) {
    return (
      <div className="merchant-profile-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">Failed to Load Account Profile</h2>
          <p className="merchant-state-panel__desc">{getApiErrorMessage(fetchError)}</p>
          <button type="button" onClick={() => refetch()} className="merchant-primary-btn">
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  const isPending = isSubmitting || updateMutation.isPending;
  const initials =
    (profile.fullName || 'MP')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'MP';

  const accountStatusUpper = (profile.accountStatus || '').toUpperCase();

  return (
    <div className="merchant-profile-page">
      {/* Page Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">Account Profile</h1>
          <p className="merchant-page-header__subtitle">
            Manage your personal account information, contact phone, and assigned platform roles.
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
          <Link href="/merchant/profile/business" className="merchant-secondary-btn">
            <Building2 size={15} aria-hidden="true" />
            <span>Business Profile</span>
          </Link>
          <Link href="/merchant/settings" className="merchant-secondary-btn">
            <Settings size={15} aria-hidden="true" />
            <span>Account Settings</span>
          </Link>
        </div>
      </header>

      {/* Hero Overview Card */}
      <section className="merchant-biz-hero" aria-label="Account summary">
        <div className="merchant-biz-hero__left">
          <div className="merchant-biz-avatar" aria-hidden="true">
            {initials}
          </div>
          <div className="merchant-biz-hero__info">
            <div className="merchant-biz-hero__badges">
              <span
                className={`merchant-biz-status ${
                  accountStatusUpper === 'ACTIVE'
                    ? 'merchant-biz-status--approved'
                    : 'merchant-biz-status--danger'
                }`}
              >
                {accountStatusUpper || 'UNKNOWN'}
              </span>
              <span
                className={`merchant-biz-status ${
                  profile.emailVerified
                    ? 'merchant-biz-status--info'
                    : 'merchant-biz-status--pending'
                }`}
              >
                {profile.emailVerified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Email Verified</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Email Unverified</span>
                  </>
                )}
              </span>
            </div>

            <h2 className="merchant-biz-hero__name">{profile.fullName}</h2>
            <p className="merchant-profile-email">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="merchant-profile-email__text">{profile.email}</span>
            </p>
          </div>
        </div>

        <div className="merchant-profile-roles">
          <span className="merchant-profile-roles__label">Assigned Roles</span>
          <div className="merchant-profile-roles__list">
            {profile.roles?.map((role) => (
              <span key={role} className="merchant-profile-role-pill">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{role}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Save Feedback Banner */}
      {statusMessage && (
        <div
          role="alert"
          className={`merchant-biz-banner ${
            statusMessage.type === 'success'
              ? 'merchant-biz-banner--success'
              : 'merchant-biz-banner--error'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <Check className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Personal Details Form Card */}
      <section className="merchant-biz-card" aria-label="Personal account details">
        <div className="merchant-biz-card__header">
          <div className="merchant-biz-card__header-left">
            <div className="merchant-biz-card__icon merchant-biz-card__icon--blue">
              <UserIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="merchant-biz-card__title">Personal Details</h2>
              <p className="merchant-biz-card__subtitle">
                Keep your personal contact details accurate for delivery and security alerts
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="merchant-profile-form" noValidate>
          <div className="merchant-form-grid">
            {/* Full Name */}
            <div className="merchant-form-field merchant-form-field--full">
              <label htmlFor="fullName" className="merchant-form-label">
                <span>Full Name</span>
                <span className="merchant-form-label__req" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="merchant-profile-input-wrap">
                <UserIcon className="merchant-profile-input-icon h-4 w-4" aria-hidden="true" />
                <input
                  id="fullName"
                  type="text"
                  {...register('fullName')}
                  placeholder="Your full name"
                  aria-invalid={!!errors.fullName}
                  className={`merchant-form-input merchant-form-input--with-icon ${
                    errors.fullName ? 'merchant-form-input--error' : ''
                  }`}
                />
              </div>
              {errors.fullName && (
                <p className="merchant-form-error" role="alert">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.fullName.message}</span>
                </p>
              )}
            </div>

            {/* Email (Read-only) */}
            <div className="merchant-form-field">
              <label htmlFor="email" className="merchant-form-label">
                <span>Email Address</span>
                <span className="merchant-form-label__opt">(Managed via security)</span>
              </label>
              <div className="merchant-profile-input-wrap">
                <Mail className="merchant-profile-input-icon h-4 w-4" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  className="merchant-form-input merchant-form-input--with-icon merchant-form-input--readonly"
                />
              </div>
              <p className="merchant-form-hint">
                Email address cannot be changed directly from profile.
              </p>
            </div>

            {/* Phone Number */}
            <div className="merchant-form-field">
              <label htmlFor="phone" className="merchant-form-label">
                <span>Phone Number</span>
                <span className="merchant-form-label__req" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="merchant-profile-input-wrap">
                <Phone className="merchant-profile-input-icon h-4 w-4" aria-hidden="true" />
                <input
                  id="phone"
                  type="tel"
                  {...register('phone')}
                  placeholder="+94 77 123 4567"
                  aria-invalid={!!errors.phone}
                  className={`merchant-form-input merchant-form-input--with-icon ${
                    errors.phone ? 'merchant-form-input--error' : ''
                  }`}
                />
              </div>
              {errors.phone && (
                <p className="merchant-form-error" role="alert">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.phone.message}</span>
                </p>
              )}
            </div>
          </div>

          {/* Account Metadata Grid */}
          <div className="merchant-profile-meta-grid">
            <div>
              <span className="merchant-profile-meta__label">Member Since</span>
              <div className="merchant-profile-meta__val">
                <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
                <span>{formatMemberDate(profile.createdAt)}</span>
              </div>
            </div>

            <div className="min-w-0">
              <span className="merchant-profile-meta__label">User ID</span>
              <div className="merchant-profile-meta__id-row">
                <span className="merchant-profile-meta__id-code" title={profile.userId}>
                  {profile.userId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyUserId(profile.userId)}
                  className="merchant-api-endpoint-copy"
                  title="Copy User ID"
                  aria-label="Copy User ID"
                >
                  {copiedUserId ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Submit Row */}
          <div className="merchant-profile-form-footer">
            {isDirty ? (
              <span className="merchant-profile-dirty-note">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>You have unsaved changes</span>
              </span>
            ) : (
              <span className="merchant-profile-clean-note">All personal details up to date</span>
            )}

            <div className="merchant-profile-footer-actions">
              {isDirty && (
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  disabled={isPending}
                  className="merchant-secondary-btn"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Discard</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isPending || !isDirty}
                className="merchant-profile-save-btn"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Quick Account Shortcuts */}
      <section className="merchant-profile-links-grid" aria-label="Account management shortcuts">
        <Link href="/merchant/profile/business" className="merchant-profile-link-card">
          <div className="merchant-profile-link-card__icon merchant-profile-link-card__icon--blue">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="merchant-profile-link-card__body">
            <span className="merchant-profile-link-card__title">Business Profile</span>
            <span className="merchant-profile-link-card__desc">
              Edit operating address &amp; documents
            </span>
          </div>
          <ArrowRight className="merchant-profile-link-card__arrow h-4 w-4" />
        </Link>

        <Link href="/merchant/settings/security" className="merchant-profile-link-card">
          <div className="merchant-profile-link-card__icon merchant-profile-link-card__icon--indigo">
            <KeyRound className="h-4 w-4" />
          </div>
          <div className="merchant-profile-link-card__body">
            <span className="merchant-profile-link-card__title">Password &amp; Security</span>
            <span className="merchant-profile-link-card__desc">
              Update login password &amp; safety settings
            </span>
          </div>
          <ArrowRight className="merchant-profile-link-card__arrow h-4 w-4" />
        </Link>

        <Link href="/merchant/settings" className="merchant-profile-link-card">
          <div className="merchant-profile-link-card__icon merchant-profile-link-card__icon--amber">
            <Settings className="h-4 w-4" />
          </div>
          <div className="merchant-profile-link-card__body">
            <span className="merchant-profile-link-card__title">Account Settings</span>
            <span className="merchant-profile-link-card__desc">
              Preferences &amp; session controls
            </span>
          </div>
          <ArrowRight className="merchant-profile-link-card__arrow h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
