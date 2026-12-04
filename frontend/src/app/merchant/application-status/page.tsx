'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Clock,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Compass,
  ArrowRight,
  Store,
  Info,
  FileText,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { fetchMyMerchantApplications } from '@/api/services/organization.api';
import type { MerchantApplicationResponse } from '@/types/organization.types';

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MerchantApplicationStatusPage() {
  const user = useAuthStore((s) => s.user);

  const {
    data: applications = [],
    isLoading,
    refetch,
    isFetching,
  } = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const approvedApp = applications.find((a) => a.status === 'APPROVED') || null;
  const latestApp = approvedApp || applications[0] || null;

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <RefreshCw className="h-6 w-6 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">
            Checking merchant application status…
          </p>
        </div>
      </div>
    );
  }

  if (approvedApp) {
    return (
      <div className="max-w-2xl mx-auto py-10">
        <div className="rounded-2xl bg-white border border-emerald-200 p-8 text-center space-y-4 shadow-xs">
          <div className="flex justify-center">
            <div className="p-4 rounded-full bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Merchant Application Approved!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Congratulations! Your business{' '}
            <strong className="text-slate-900">{approvedApp.businessName}</strong> has been approved
            as an official SwiftDrop Merchant Partner.
          </p>
          <div className="pt-2">
            <Link href="/merchant/dashboard" className="merchant-primary-btn">
              <span>Go to Merchant Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!latestApp) {
    return (
      <div className="max-w-2xl mx-auto py-10">
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mx-auto">
            <Store className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">No Application on Record</h1>
          <p className="text-sm text-slate-500">
            You have not submitted a merchant registration application yet.
          </p>
          <Link href="/merchant-register" className="merchant-primary-btn">
            Register Your Business
          </Link>
        </div>
      </div>
    );
  }

  const status = (latestApp.status || '').toUpperCase();
  const isPending = status === 'PENDING';
  const isMoreInfo = status === 'MORE_INFORMATION_REQUIRED';
  const isSuspended = status === 'SUSPENDED';
  const isTerminated = status === 'TERMINATED';

  const borderAccent = isMoreInfo
    ? 'border-l-sky-500'
    : isPending
      ? 'border-l-amber-500'
      : isTerminated
        ? 'border-l-slate-500'
        : 'border-l-rose-500';

  const iconBoxCls = isMoreInfo
    ? 'bg-sky-50 border-sky-200 text-sky-600'
    : isPending
      ? 'bg-amber-50 border-amber-200 text-amber-600'
      : isTerminated
        ? 'bg-slate-100 border-slate-300 text-slate-600'
        : 'bg-rose-50 border-rose-200 text-rose-600';

  const badgeCls = isMoreInfo
    ? 'bg-sky-50 text-sky-700 border-sky-200'
    : isPending
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : isTerminated
        ? 'bg-slate-100 text-slate-700 border-slate-300'
        : 'bg-rose-50 text-rose-700 border-rose-200';

  const heading = isMoreInfo
    ? 'Additional Information Requested'
    : isPending
      ? 'Your Merchant Application is Under Review'
      : isSuspended
        ? 'Merchant Account Suspended'
        : isTerminated
          ? 'Merchant Account Terminated'
          : 'Merchant Application Rejected';

  const description = isMoreInfo
    ? latestApp.infoRequestMessage ||
      'Head Office Administration requested additional details or supporting documents before approving your application.'
    : isPending
      ? 'Head Office Administration is currently verifying your business registration and operating branch details. Full merchant shipment dispatch will unlock automatically once approved.'
      : isSuspended
        ? `Your merchant partner account (${latestApp.id}) is currently suspended. Reason: ${
            latestApp.suspensionReason || 'Please contact Head Office Administration.'
          }`
        : isTerminated
          ? `Your merchant partner account (${latestApp.id}) has been permanently terminated. Reason: ${
              latestApp.suspensionReason ||
              latestApp.rejectionReason ||
              'Please contact Head Office Administration.'
            }`
          : `Your merchant application (${latestApp.id}) was not approved. Reason: ${
              latestApp.rejectionReason || 'Please contact Head Office support.'
            }`;

  return (
    <div className="dispatcher-overview max-w-3xl mx-auto py-6">
      <div
        className={`rounded-2xl bg-white border border-slate-200 border-l-4 p-8 shadow-xs ${borderAccent}`}
      >
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-xl border shrink-0 ${iconBoxCls}`}>
            {isMoreInfo ? (
              <Info className="h-7 w-7" />
            ) : isPending ? (
              <Clock className="h-7 w-7" />
            ) : (
              <ShieldAlert className="h-7 w-7" />
            )}
          </div>
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Merchant Onboarding Status
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${badgeCls}`}>
                {latestApp.statusLabel || status.replace(/_/g, ' ')}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">{heading}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{description}</p>

            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 font-medium block">Application Code</span>
                <span className="font-mono font-bold text-slate-900">{latestApp.id}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">Business Name</span>
                <span className="font-bold text-slate-900">{latestApp.businessName}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">Category</span>
                <span className="text-slate-700 font-medium">
                  {latestApp.categoryLabel || latestApp.category}
                </span>
              </div>
              <div>
                <span className="text-slate-500 font-medium block">Submitted Date</span>
                <span className="text-slate-700 font-medium">
                  {formatDateTime(latestApp.submittedAt)}
                </span>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap gap-3">
              {isMoreInfo && (
                <Link href="/merchant/profile/business" className="merchant-primary-btn">
                  <FileText className="h-3.5 w-3.5" />
                  <span>Review &amp; Resubmit</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className={isMoreInfo ? 'dispatcher-overview__refresh-btn' : 'merchant-primary-btn'}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                <span>{isFetching ? 'Refreshing…' : 'Refresh Status'}</span>
              </button>
              <Link href="/merchant/tracking" className="dispatcher-overview__refresh-btn">
                <Compass className="h-3.5 w-3.5" />
                <span>Track Existing Parcels</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
