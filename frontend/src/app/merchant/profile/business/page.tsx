'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Settings,
  User,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { fetchMyMerchantApplications } from '@/api/services/organization.api';
import type { MerchantApplicationResponse } from '@/types/organization.types';

function StatusBadge({ status }: { status: string }) {
  const normalized = (status || '').toUpperCase();
  const styles =
    {
      APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
      MORE_INFORMATION_REQUIRED: 'bg-sky-50 text-sky-700 border-sky-200',
      REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
      SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
      TERMINATED: 'bg-slate-100 text-slate-700 border-slate-300',
    }[normalized] || 'bg-slate-100 text-slate-700 border-slate-200';

  const Icon =
    normalized === 'APPROVED'
      ? CheckCircle2
      : normalized === 'PENDING' || normalized === 'MORE_INFORMATION_REQUIRED'
        ? Clock
        : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${styles}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {normalized.replace(/_/g, ' ')}
    </span>
  );
}

function InfoRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: string | null;
  icon?: React.ElementType;
}) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-100 last:border-0">
      {Icon && (
        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-500 flex items-center justify-center shrink-0 mt-0.5">
          <Icon className="h-4 w-4" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <span className="text-xs font-medium text-slate-500 block">{label}</span>
        <span className="text-sm font-semibold text-slate-900 break-words mt-0.5 block">
          {value}
        </span>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  iconTone = 'bg-blue-50 text-blue-600 border-blue-100',
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  iconTone?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
      <div className="flex items-center gap-3 pb-4 mb-2 border-b border-slate-100">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div>{children}</div>
    </section>
  );
}

function formatDateTime(dateStr?: string | null): string | undefined {
  if (!dateStr) return undefined;
  try {
    return new Date(dateStr).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export default function MerchantBusinessProfilePage() {
  const user = useAuthStore((s) => s.user);

  const {
    data: applications = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const app = applications.find((a) => a.status === 'APPROVED') || applications[0] || null;

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <RefreshCw className="h-7 w-7 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">Loading business profile…</p>
          <p className="text-xs text-slate-500 mt-1">
            Fetching your verified merchant details from Organization Service
          </p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-5xl mx-auto py-12">
        <div className="bg-white border border-rose-200 rounded-2xl p-10 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <p className="text-base font-bold text-slate-900">Could not load business profile</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            We could not reach the Organization Service right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="merchant-primary-btn mt-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="max-w-5xl mx-auto py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">No Merchant Application Found</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            You have not submitted a merchant onboarding application yet.
          </p>
          <Link href="/merchant-register" className="merchant-primary-btn">
            Register as Merchant
          </Link>
        </div>
      </div>
    );
  }

  const businessInitials = (app.businessName || 'MB')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="dispatcher-overview max-w-5xl mx-auto">
      {/* Page Header matching SwiftDrop Dashboard Header */}
      <header className="dispatcher-overview__header">
        <div className="dispatcher-overview__title-group">
          <h1 className="dispatcher-overview__title">Business Profile</h1>
          <p className="dispatcher-overview__subtitle">
            View your registered merchant organization details, primary contact, and verification
            status.
          </p>
        </div>

        <div className="dispatcher-overview__actions">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="dispatcher-overview__refresh-btn"
          >
            <RefreshCw
              size={15}
              className={`dispatcher-overview__refresh-icon ${
                isFetching ? 'dispatcher-overview__refresh-icon--spinning' : ''
              }`}
              aria-hidden="true"
            />
            <span>{isFetching ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <Link href="/profile" className="merchant-primary-btn">
            <User size={15} aria-hidden="true" />
            <span>Manage Account Profile</span>
          </Link>
        </div>
      </header>

      {/* Hero Summary Card (aligned with Customer Dashboard Hero Card) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 font-extrabold text-lg flex items-center justify-center shrink-0">
            {businessInitials}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={app.status} />
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-xs font-mono font-semibold">
                {app.id}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 truncate">{app.businessName}</h2>
            <p className="text-sm text-slate-500">
              {app.categoryLabel || app.category}
              {app.businessAddress?.city ? ` · ${app.businessAddress.city}` : ''}
              {app.businessAddress?.nearestBranch
                ? ` · Nearest Hub: ${app.businessAddress.nearestBranch}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:justify-end">
          <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Registration #
            </span>
            <span className="text-sm font-bold font-mono text-slate-900 mt-0.5 block">
              {app.businessRegistrationNumber}
            </span>
          </div>
          {app.expectedDailyVolume && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Daily Volume
              </span>
              <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                {app.expectedDailyVolume}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Rejection Notice */}
      {app.status === 'REJECTED' && app.rejectionReason && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-5 py-4 flex items-start gap-3">
          <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-rose-900">Application Rejected</p>
            <p className="text-sm text-rose-700 mt-0.5 leading-relaxed">{app.rejectionReason}</p>
          </div>
        </div>
      )}

      {/* Organized 2-Column Information Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SectionCard
          title="Business Information"
          subtitle="Registered commercial entity details"
          icon={Building2}
          iconTone="bg-blue-50 text-blue-600 border-blue-100"
        >
          <InfoRow label="Business Name" value={app.businessName} icon={Building2} />
          <InfoRow label="Legal Name" value={app.legalName} icon={FileText} />
          <InfoRow
            label="Registration Number"
            value={app.businessRegistrationNumber}
            icon={FileText}
          />
          <InfoRow
            label="Business Category"
            value={app.categoryLabel || app.category}
            icon={Package}
          />
          <InfoRow
            label="Expected Daily Volume"
            value={app.expectedDailyVolume}
            icon={Package}
          />
        </SectionCard>

        <SectionCard
          title="Primary Contact"
          subtitle="Authorized business representative"
          icon={User}
          iconTone="bg-indigo-50 text-indigo-600 border-indigo-100"
        >
          <InfoRow label="Contact Full Name" value={app.contactPerson?.fullName} icon={User} />
          <InfoRow
            label="Designation"
            value={app.contactPerson?.designation}
            icon={FileText}
          />
          <InfoRow label="Business Email" value={app.contactPerson?.email} icon={Mail} />
          <InfoRow label="Telephone Number" value={app.contactPerson?.phone} icon={Phone} />
        </SectionCard>

        <SectionCard
          title="Business Address"
          subtitle="Primary operating location and assigned hub"
          icon={MapPin}
          iconTone="bg-emerald-50 text-emerald-600 border-emerald-100"
        >
          <InfoRow label="Street Address" value={app.businessAddress?.street} icon={MapPin} />
          <InfoRow label="City" value={app.businessAddress?.city} icon={MapPin} />
          <InfoRow label="District" value={app.businessAddress?.district} icon={MapPin} />
          <InfoRow label="Postal Code" value={app.businessAddress?.postalCode} icon={MapPin} />
          <InfoRow
            label="Nearest SwiftDrop Branch"
            value={app.businessAddress?.nearestBranch}
            icon={Building2}
          />
        </SectionCard>

        <SectionCard
          title="Application Timeline"
          subtitle="Submission and verification audit trail"
          icon={Clock}
          iconTone="bg-amber-50 text-amber-600 border-amber-100"
        >
          <InfoRow label="Submitted At" value={formatDateTime(app.submittedAt)} icon={Clock} />
          <InfoRow label="Last Updated" value={formatDateTime(app.updatedAt)} icon={Clock} />
          <InfoRow label="Reviewed At" value={formatDateTime(app.reviewedAt)} icon={CheckCircle2} />
          <InfoRow label="Reviewed By" value={app.reviewedBy} icon={User} />
          <InfoRow label="Review Notes" value={app.reviewNotes} icon={FileText} />
        </SectionCard>
      </div>

      {/* Account Actions Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Account &amp; Profile Actions</h2>
            <p className="text-xs text-slate-500 mt-1">
              Registered business verification fields are locked for compliance. To request changes
              to legal business details, contact SwiftDrop Head Office support.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <User className="h-4 w-4 text-slate-500" />
              <span>Manage Account Profile</span>
            </Link>
            <Link
              href="/settings/account"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
            >
              <Settings className="h-4 w-4 text-slate-500" />
              <span>Account Settings</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
