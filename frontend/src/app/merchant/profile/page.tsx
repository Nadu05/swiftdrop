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
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Save,
  Settings,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';

export default function MerchantUserProfilePage() {
  const { data: profile, isLoading, error: fetchError } = useUserProfile();
  const updateMutation = useUpdateProfile();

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

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <Loader2 className="h-7 w-7 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">Loading user profile…</p>
          <p className="text-xs text-slate-500 mt-1">
            Fetching your account identity from Identity Service
          </p>
        </div>
      </div>
    );
  }

  if (fetchError || !profile) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 shadow-xs">
          <div className="flex items-center gap-3 text-rose-700">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Failed to load profile</h2>
              <p className="text-sm text-slate-600 mt-0.5">{getApiErrorMessage(fetchError)}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isPending = isSubmitting || updateMutation.isPending;
  const initials = (profile.fullName || 'MP')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="dispatcher-overview max-w-4xl mx-auto">
      {/* Page Header */}
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <h1 className="dispatcher-overview__title">User Profile</h1>
          <p className="dispatcher-overview__subtitle">
            Manage your personal account information, contact phone, and assigned platform roles.
          </p>
        </div>

        <div className="dispatcher-overview__actions">
          <Link href="/merchant/profile/business" className="dispatcher-overview__refresh-btn">
            <Building2 size={15} aria-hidden="true" />
            <span>Business Profile</span>
          </Link>
          <Link href="/merchant/settings" className="dispatcher-overview__refresh-btn">
            <Settings size={15} aria-hidden="true" />
            <span>Account Settings</span>
          </Link>
        </div>
      </header>

      {/* Profile Hero Overview Card (matching Customer Dashboard Hero Card) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-extrabold text-xl flex items-center justify-center shrink-0 shadow-xs">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  profile.accountStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {profile.accountStatus}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  profile.emailVerified
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {profile.emailVerified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Email Verified
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5" />
                    Email Unverified
                  </>
                )}
              </span>
            </div>

            <h2 className="text-xl font-extrabold text-slate-900 truncate">{profile.fullName}</h2>
            <p className="text-sm text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{profile.email}</span>
            </p>
          </div>
        </div>

        {/* Assigned Roles */}
        <div className="flex flex-col md:items-end gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Assigned Roles
          </span>
          <div className="flex flex-wrap gap-1.5 md:justify-end">
            {profile.roles?.map((role) => (
              <span
                key={role}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {role}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Save Feedback Banner */}
      {statusMessage && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3.5 text-sm font-medium flex items-center gap-2.5 border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <Check className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Personal Details Form Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <UserIcon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Personal Details</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Keep your personal contact details accurate for delivery and security alerts
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <label
                htmlFor="fullName"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="fullName"
                  type="text"
                  {...register('fullName')}
                  placeholder="Your full name"
                  className={`w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border ${
                    errors.fullName
                      ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'
                  } text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition-all`}
                />
              </div>
              {errors.fullName && (
                <p className="text-xs font-medium text-rose-600 mt-1.5">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            {/* Email (Read-only) */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Address{' '}
                <span className="font-normal text-slate-400">(Managed via security)</span>
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500 cursor-not-allowed"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                Email address cannot be changed directly from profile.
              </p>
            </div>

            {/* Phone Number */}
            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="phone"
                  type="tel"
                  {...register('phone')}
                  placeholder="+94 77 123 4567"
                  className={`w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border ${
                    errors.phone
                      ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/15'
                      : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'
                  } text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition-all`}
                />
              </div>
              {errors.phone && (
                <p className="text-xs font-medium text-rose-600 mt-1.5">{errors.phone.message}</p>
              )}
            </div>
          </div>

          {/* Account Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Member Since
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mt-1">
                <Calendar className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  {new Date(profile.createdAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                User ID
              </span>
              <span className="text-xs font-mono font-semibold text-slate-700 mt-1.5 block truncate">
                {profile.userId}
              </span>
            </div>
          </div>

          {/* Submit Row */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={isPending || !isDirty}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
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
        </form>
      </section>
    </div>
  );
}
