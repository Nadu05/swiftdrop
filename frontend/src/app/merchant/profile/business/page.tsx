'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  History,
  Info,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Send,
  Settings,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  fetchMyMerchantApplications,
  getMerchantDocumentDownloadUrl,
  resubmitMerchantApplication,
  updateMyMerchantProfile,
  uploadMerchantDocument,
} from '@/api/services/organization.api';
import type {
  MerchantApplicationDocumentDto,
  MerchantApplicationHistoryDto,
  MerchantApplicationResponse,
  MerchantProfileUpdateRequest,
} from '@/types/organization.types';

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

const DOCUMENT_TYPES = [
  { value: 'BR_CERTIFICATE', label: 'Business Registration Certificate' },
  { value: 'PROOF_OF_ADDRESS', label: 'Proof of Business Address' },
  { value: 'VAT_REGISTRATION', label: 'VAT / Tax Registration' },
  { value: 'BANK_STATEMENT', label: 'Bank Verification Document' },
] as const;

const businessProfileEditSchema = z.object({
  contactFullName: z.string().trim().min(2, 'Contact full name is required'),
  contactDesignation: z.string().trim().optional(),
  contactPhone: z.string().trim().min(9, 'Contact phone is required'),
  streetAddress: z.string().trim().min(5, 'Street address is required'),
  city: z.string().trim().min(2, 'City is required'),
  district: z.string().trim().optional(),
  postalCode: z
    .string()
    .trim()
    .refine((val) => val === '' || /^\d{5}$/.test(val), {
      message: 'Postal code must be a 5-digit code (e.g. 00200)',
    }),
  expectedDailyVolume: z.string().trim().optional(),
});

type BusinessProfileEditValues = z.infer<typeof businessProfileEditSchema>;

function StatusBadge({ status }: { status: string }) {
  const normalized = (status || '').toUpperCase();
  const modifier =
    {
      APPROVED: 'merchant-biz-status--approved',
      PENDING: 'merchant-biz-status--pending',
      MORE_INFORMATION_REQUIRED: 'merchant-biz-status--info',
      REJECTED: 'merchant-biz-status--danger',
      SUSPENDED: 'merchant-biz-status--danger',
      TERMINATED: 'merchant-biz-status--neutral',
    }[normalized] || 'merchant-biz-status--neutral';

  const Icon =
    normalized === 'APPROVED'
      ? CheckCircle2
      : normalized === 'PENDING' || normalized === 'MORE_INFORMATION_REQUIRED'
        ? Clock
        : XCircle;

  return (
    <span className={`merchant-biz-status ${modifier}`}>
      <Icon className="h-3.5 w-3.5" />
      <span>{normalized.replace(/_/g, ' ')}</span>
    </span>
  );
}

function DocumentStatusBadge({ status }: { status: string }) {
  const s = (status || '').toUpperCase();
  const modifier =
    s === 'VERIFIED'
      ? 'merchant-biz-doc-badge--verified'
      : s === 'REJECTED'
        ? 'merchant-biz-doc-badge--rejected'
        : 'merchant-biz-doc-badge--submitted';
  return (
    <span className={`merchant-biz-doc-badge ${modifier}`}>{s || 'SUBMITTED'}</span>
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
    <div className="merchant-biz-row">
      {Icon && (
        <div className="merchant-biz-row__icon">
          <Icon className="h-4 w-4" />
        </div>
      )}
      <div className="merchant-biz-row__content">
        <span className="merchant-biz-row__label">{label}</span>
        <span className="merchant-biz-row__value">{value}</span>
      </div>
    </div>
  );
}

type CardTone = 'blue' | 'indigo' | 'emerald' | 'amber' | 'slate';

function SectionCard({
  title,
  subtitle,
  icon: Icon,
  tone = 'blue',
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  tone?: CardTone;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="merchant-biz-card">
      <div className="merchant-biz-card__header">
        <div className="merchant-biz-card__header-left">
          <div className={`merchant-biz-card__icon merchant-biz-card__icon--${tone}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <h2 className="merchant-biz-card__title">{title}</h2>
            {subtitle && <p className="merchant-biz-card__subtitle">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div>{children}</div>
    </section>
  );
}

function formatDateTime(dateStr?: string | null): string | undefined {
  if (!dateStr) return undefined;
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MerchantBusinessProfilePage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editMode, setEditMode] = useState<'edit' | 'resubmit' | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [copiedId, setCopiedId] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState<string>('BR_CERTIFICATE');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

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

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BusinessProfileEditValues>({
    resolver: zodResolver(businessProfileEditSchema),
    defaultValues: {
      contactFullName: '',
      contactDesignation: '',
      contactPhone: '',
      streetAddress: '',
      city: '',
      district: '',
      postalCode: '',
      expectedDailyVolume: '',
    },
  });

  useEffect(() => {
    if (!editMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditMode(null);
        setModalError(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editMode]);

  const showBanner = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    if (type === 'success') {
      setTimeout(() => setBanner(null), 4500);
    }
  };

  const profileSaveMutation = useMutation({
    mutationFn: ({
      mode,
      appId,
      payload,
    }: {
      mode: 'edit' | 'resubmit';
      appId: string;
      payload: MerchantProfileUpdateRequest;
    }) =>
      mode === 'resubmit'
        ? resubmitMerchantApplication(appId, payload)
        : updateMyMerchantProfile(payload),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'applications', 'my'] });
      setEditMode(null);
      setModalError(null);
      showBanner(
        'success',
        vars.mode === 'resubmit'
          ? 'Application updated and resubmitted for Head Office review.'
          : 'Business profile details updated successfully.'
      );
    },
    onError: (err: Error) => {
      setModalError(err?.message || 'Unable to update business profile.');
    },
  });

  const uploadDocMutation = useMutation({
    mutationFn: ({ appId, file, docType }: { appId: string; file: File; docType: string }) =>
      uploadMerchantDocument(appId, file, docType),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'applications', 'my'] });
      setSelectedFile(null);
      setDocError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      showBanner('success', 'Business document uploaded successfully.');
    },
    onError: (err: Error) => {
      setDocError(err?.message || 'Unable to upload document. Please check file type and size.');
    },
  });

  const openEditModal = (mode: 'edit' | 'resubmit') => {
    if (!app) return;
    setModalError(null);
    reset({
      contactFullName: app.contactPerson?.fullName || '',
      contactDesignation: app.contactPerson?.designation || '',
      contactPhone: app.contactPerson?.phone || '',
      streetAddress: app.businessAddress?.street || '',
      city: app.businessAddress?.city || '',
      district: app.businessAddress?.district || '',
      postalCode: app.businessAddress?.postalCode || '',
      expectedDailyVolume: app.expectedDailyVolume || '',
    });
    setEditMode(mode);
  };

  const onProfileSubmit = (values: BusinessProfileEditValues) => {
    if (!app || !editMode) return;
    setModalError(null);
    const payload: MerchantProfileUpdateRequest = {
      contactFullName: values.contactFullName.trim(),
      contactDesignation: values.contactDesignation?.trim() || undefined,
      contactPhone: values.contactPhone.trim(),
      streetAddress: values.streetAddress.trim(),
      city: values.city.trim(),
      district: values.district?.trim() || undefined,
      postalCode: values.postalCode?.trim() || undefined,
      expectedDailyVolume: values.expectedDailyVolume?.trim() || undefined,
    };
    profileSaveMutation.mutate({ mode: editMode, appId: app.id, payload });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setDocError('Document exceeds the 5 MB maximum file size limit.');
      setSelectedFile(null);
      return;
    }
    if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setDocError('Only PDF, PNG, and JPEG files are supported.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setDocError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUploadDocument = () => {
    if (!app || !selectedFile) return;
    setDocError(null);
    uploadDocMutation.mutate({
      appId: app.id,
      file: selectedFile,
      docType: selectedDocType,
    });
  };

  const handleCopyAppId = async (applicationId: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(applicationId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failures without showing false confirmation
    }
  };

  if (isLoading) {
    return (
      <div className="merchant-biz-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Loading Business Profile…</h2>
          <p className="merchant-state-panel__desc">
            Fetching your verified merchant details, documents, and audit trail from the
            Organization Service.
          </p>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="merchant-biz-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon merchant-state-panel__icon--warning">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">Could Not Load Business Profile</h2>
          <p className="merchant-state-panel__desc">
            We could not reach the Organization Service right now. Please try refreshing in a
            moment.
          </p>
          <button type="button" onClick={() => refetch()} className="merchant-primary-btn">
            <RefreshCw className="h-4 w-4" />
            <span>Try Again</span>
          </button>
        </div>
      </div>
    );
  }

  if (!app) {
    return (
      <div className="merchant-biz-page">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="merchant-state-panel__title">No Merchant Application Found</h2>
          <p className="merchant-state-panel__desc">
            You have not submitted a merchant onboarding application yet. Complete registration to
            unlock commercial deliveries.
          </p>
          <Link href="/merchant-register" className="merchant-primary-btn">
            <span>Register as Merchant</span>
          </Link>
        </div>
      </div>
    );
  }

  const businessInitials =
    (app.businessName || 'MB')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'MB';

  const documents: MerchantApplicationDocumentDto[] = Array.isArray(app.documents)
    ? app.documents
    : [];
  const history: MerchantApplicationHistoryDto[] = Array.isArray(app.history) ? app.history : [];
  const canEditProfile = app.status !== 'REJECTED' && app.status !== 'TERMINATED';
  const canUploadDocs = app.status !== 'TERMINATED';

  return (
    <div className="merchant-biz-page">
      {/* Page Header */}
      <header className="merchant-page-header">
        <div className="merchant-page-header__title-group">
          <h1 className="merchant-page-header__title">Business Profile</h1>
          <p className="merchant-page-header__subtitle">
            View and maintain your registered merchant details, verification documents, and audit
            history.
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
          {canEditProfile && (
            <button
              type="button"
              onClick={() =>
                openEditModal(app.status === 'MORE_INFORMATION_REQUIRED' ? 'resubmit' : 'edit')
              }
              className="merchant-primary-btn"
            >
              <Edit3 size={15} aria-hidden="true" />
              <span>
                {app.status === 'MORE_INFORMATION_REQUIRED'
                  ? 'Update & Resubmit'
                  : 'Edit Business Details'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="alert"
          className={`merchant-biz-banner ${
            banner.type === 'success'
              ? 'merchant-biz-banner--success'
              : 'merchant-biz-banner--error'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Hero Summary Card */}
      <section className="merchant-biz-hero" aria-label="Registered business overview">
        <div className="merchant-biz-hero__left">
          <div className="merchant-biz-avatar" aria-hidden="true">
            {businessInitials}
          </div>
          <div className="merchant-biz-hero__info">
            <div className="merchant-biz-hero__badges">
              <StatusBadge status={app.status} />
              <span className="merchant-biz-id-pill">
                <span>{app.id}</span>
                <button
                  type="button"
                  onClick={() => handleCopyAppId(app.id)}
                  className="merchant-biz-id-copy"
                  title="Copy Application ID"
                  aria-label="Copy Application ID"
                >
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </span>
            </div>
            <h2 className="merchant-biz-hero__name">{app.businessName}</h2>
            <p className="merchant-biz-hero__meta">
              {app.categoryLabel || app.category}
              {app.businessAddress?.city ? ` · ${app.businessAddress.city}` : ''}
              {app.businessAddress?.nearestBranch
                ? ` · Nearest Hub: ${app.businessAddress.nearestBranch}`
                : ''}
            </p>
          </div>
        </div>

        <div className="merchant-biz-hero__stats">
          <div className="merchant-biz-stat-box">
            <span className="merchant-biz-stat-box__label">Registration #</span>
            <span className="merchant-biz-stat-box__value merchant-biz-stat-box__value--mono">
              {app.businessRegistrationNumber}
            </span>
          </div>
          {app.expectedDailyVolume && (
            <div className="merchant-biz-stat-box">
              <span className="merchant-biz-stat-box__label">Daily Volume</span>
              <span className="merchant-biz-stat-box__value">{app.expectedDailyVolume}</span>
            </div>
          )}
        </div>
      </section>

      {/* Status-Specific Notices */}
      {app.status === 'MORE_INFORMATION_REQUIRED' && (
        <div className="merchant-biz-notice merchant-biz-notice--info" role="status">
          <div className="merchant-biz-notice__left">
            <Info className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            <div>
              <p className="merchant-biz-notice__title">Additional Information Requested</p>
              <p className="merchant-biz-notice__desc">
                {app.infoRequestMessage ||
                  'Head Office Administration requested additional details or supporting documents before approving your application.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openEditModal('resubmit')}
            className="merchant-primary-btn shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Update &amp; Resubmit</span>
          </button>
        </div>
      )}

      {app.status === 'REJECTED' && (
        <div className="merchant-biz-notice merchant-biz-notice--danger" role="status">
          <div className="merchant-biz-notice__left">
            <XCircle className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            <div>
              <p className="merchant-biz-notice__title">Application Rejected</p>
              <p className="merchant-biz-notice__desc">
                {app.rejectionReason || 'Please contact SwiftDrop Head Office support for details.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {app.status === 'SUSPENDED' && (
        <div className="merchant-biz-notice merchant-biz-notice--danger" role="status">
          <div className="merchant-biz-notice__left">
            <AlertTriangle className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            <div>
              <p className="merchant-biz-notice__title">Merchant Account Suspended</p>
              <p className="merchant-biz-notice__desc">
                {app.suspensionReason ||
                  'Your merchant partner account is currently suspended. Contact Head Office Administration to request reinstatement.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {app.status === 'TERMINATED' && (
        <div className="merchant-biz-notice merchant-biz-notice--neutral" role="status">
          <div className="merchant-biz-notice__left">
            <XCircle className="h-5 w-5 shrink-0" style={{ marginTop: 2 }} />
            <div>
              <p className="merchant-biz-notice__title">Merchant Account Terminated</p>
              <p className="merchant-biz-notice__desc">
                {app.suspensionReason ||
                  app.rejectionReason ||
                  'This merchant account has been permanently terminated.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Organized 2-Column Information Grid */}
      <div className="merchant-biz-grid">
        <SectionCard
          title="Business Information"
          subtitle="Registered commercial entity details"
          icon={Building2}
          tone="blue"
          action={
            <span
              className="merchant-biz-lock-pill"
              title="Legal entity details are locked for compliance"
            >
              <Lock className="h-3 w-3" />
              <span>Verified Entity</span>
            </span>
          }
        >
          <div className="merchant-biz-row-list">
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
          </div>
        </SectionCard>

        <SectionCard
          title="Primary Contact"
          subtitle="Authorized business representative"
          icon={User}
          tone="indigo"
          action={
            canEditProfile ? (
              <button
                type="button"
                onClick={() =>
                  openEditModal(app.status === 'MORE_INFORMATION_REQUIRED' ? 'resubmit' : 'edit')
                }
                className="merchant-biz-card__action"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            ) : undefined
          }
        >
          <div className="merchant-biz-row-list">
            <InfoRow label="Contact Full Name" value={app.contactPerson?.fullName} icon={User} />
            <InfoRow
              label="Designation"
              value={app.contactPerson?.designation}
              icon={FileText}
            />
            <InfoRow label="Business Email" value={app.contactPerson?.email} icon={Mail} />
            <InfoRow label="Telephone Number" value={app.contactPerson?.phone} icon={Phone} />
          </div>
        </SectionCard>

        <SectionCard
          title="Business Address"
          subtitle="Primary operating location and assigned hub"
          icon={MapPin}
          tone="emerald"
          action={
            <Link href="/merchant/pickup-locations" className="merchant-biz-card__action">
              <span>Pickup Locations →</span>
            </Link>
          }
        >
          <div className="merchant-biz-row-list">
            <InfoRow label="Street Address" value={app.businessAddress?.street} icon={MapPin} />
            <InfoRow label="City" value={app.businessAddress?.city} icon={MapPin} />
            <InfoRow label="District" value={app.businessAddress?.district} icon={MapPin} />
            <InfoRow label="Postal Code" value={app.businessAddress?.postalCode} icon={MapPin} />
            <InfoRow
              label="Nearest SwiftDrop Branch"
              value={app.businessAddress?.nearestBranch}
              icon={Building2}
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Application Timeline"
          subtitle="Submission and verification summary"
          icon={Clock}
          tone="amber"
        >
          <div className="merchant-biz-row-list">
            <InfoRow label="Submitted At" value={formatDateTime(app.submittedAt)} icon={Clock} />
            <InfoRow label="Last Updated" value={formatDateTime(app.updatedAt)} icon={Clock} />
            <InfoRow
              label="Reviewed At"
              value={formatDateTime(app.reviewedAt)}
              icon={CheckCircle2}
            />
            <InfoRow label="Reviewed By" value={app.reviewedBy} icon={User} />
            <InfoRow label="Review Notes" value={app.reviewNotes} icon={FileText} />
          </div>
        </SectionCard>
      </div>

      {/* Business Verification Documents Card */}
      <SectionCard
        title="Business Verification Documents"
        subtitle="Upload or download registration, address, tax, or bank documents (PDF, PNG, JPG — max 5 MB)"
        icon={FileText}
        tone="blue"
      >
        {canUploadDocs && (
          <div className="merchant-biz-upload-box">
            <div className="merchant-biz-upload-grid">
              <div className="merchant-form-field">
                <label htmlFor="docTypeSelect" className="merchant-form-label">
                  Document Type
                </label>
                <select
                  id="docTypeSelect"
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value)}
                  className="merchant-form-select"
                >
                  {DOCUMENT_TYPES.map((dt) => (
                    <option key={dt.value} value={dt.value}>
                      {dt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="merchant-form-field">
                <label htmlFor="docFileInput" className="merchant-form-label">
                  Select File (PDF, PNG, JPG)
                </label>
                <input
                  ref={fileInputRef}
                  id="docFileInput"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  onChange={handleFileChange}
                  className="merchant-biz-file-hidden"
                />
                <div
                  className={`merchant-biz-file-picker ${
                    selectedFile ? 'merchant-biz-file-picker--has-file' : ''
                  }`}
                >
                  <label htmlFor="docFileInput" className="merchant-biz-file-picker__trigger">
                    <Upload className="h-4 w-4 text-blue-600 shrink-0" />
                    <span className={selectedFile ? 'merchant-biz-file-picker__name' : ''}>
                      {selectedFile ? selectedFile.name : 'Choose PDF, PNG or JPG file…'}
                    </span>
                    {selectedFile && (
                      <span className="merchant-biz-file-picker__size">
                        ({formatFileSize(selectedFile.size)})
                      </span>
                    )}
                  </label>
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={handleClearFile}
                      aria-label="Clear selected file"
                      className="merchant-biz-file-picker__clear"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleUploadDocument}
                  disabled={!selectedFile || uploadDocMutation.isPending}
                  className="merchant-biz-upload-btn"
                >
                  {uploadDocMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Uploading…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>Upload Document</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {docError && (
              <p className="merchant-form-error" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{docError}</span>
              </p>
            )}
          </div>
        )}

        {documents.length === 0 ? (
          <div className="merchant-state-panel">
            <div className="merchant-state-panel__icon">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="merchant-state-panel__title">No Documents Uploaded Yet</h3>
            <p className="merchant-state-panel__desc">
              Upload your Business Registration Certificate or address proof above for compliance
              verification.
            </p>
          </div>
        ) : (
          <div className="merchant-biz-doc-list">
            {documents.map((doc) => (
              <div key={doc.id} className="merchant-biz-doc-item">
                <div className="merchant-biz-doc-item__left">
                  <div className="merchant-biz-doc-item__icon">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="merchant-biz-doc-item__title-row">
                      <span className="merchant-biz-doc-item__title">
                        {doc.title || doc.type.replace(/_/g, ' ')}
                      </span>
                      <DocumentStatusBadge status={doc.status} />
                    </div>
                    <p className="merchant-biz-doc-item__meta">
                      {doc.fileName}
                      {doc.fileSize ? ` · ${doc.fileSize}` : ''}
                      {doc.uploadedAt ? ` · Uploaded ${formatDateTime(doc.uploadedAt)}` : ''}
                    </p>
                  </div>
                </div>
                <a
                  href={getMerchantDocumentDownloadUrl(app.id, doc.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="merchant-secondary-btn"
                >
                  <Download className="h-4 w-4" />
                  <span>Download</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Application Audit History Card */}
      {history.length > 0 && (
        <SectionCard
          title="Verification Audit History"
          subtitle="Chronological log of onboarding submissions, reviews, and status changes"
          icon={History}
          tone="slate"
        >
          <ol className="merchant-biz-history">
            {history.map((entry, idx) => {
              const isLatest = idx === history.length - 1;
              const statusTransition = entry.previousStatus
                ? `${entry.previousStatus.replace(/_/g, ' ')} → ${entry.newStatus.replace(/_/g, ' ')}`
                : entry.newStatus.replace(/_/g, ' ');
              return (
                <li key={entry.id ?? idx} className="merchant-biz-history-item">
                  <div className="merchant-biz-history__rail">
                    <span
                      className={`merchant-biz-history__dot ${
                        isLatest ? 'merchant-biz-history__dot--latest' : ''
                      }`}
                    >
                      <span className="merchant-biz-history__inner" />
                    </span>
                  </div>
                  <div className="merchant-biz-history__body">
                    <div className="merchant-biz-history__top">
                      <div className="merchant-biz-history__action-group">
                        <span className="merchant-biz-history__action">
                          {entry.action.replace(/_/g, ' ')}
                        </span>
                        <span className="merchant-biz-history__transition-pill">
                          {statusTransition}
                        </span>
                      </div>
                      <span className="merchant-biz-history__time">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    {entry.reason && (
                      <p className="merchant-biz-history__reason">{entry.reason}</p>
                    )}
                    <p className="merchant-biz-history__actor">By {entry.actorEmail}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </SectionCard>
      )}

      {/* Account Actions Card */}
      <section className="merchant-biz-footer-card" aria-label="Account and profile navigation">
        <div className="merchant-biz-footer-card__text">
          <h2 className="merchant-biz-footer-card__title">Account &amp; Profile Actions</h2>
          <p className="merchant-biz-footer-card__desc">
            Legal entity fields (Business Name, Legal Name, Registration #, Category) are locked
            for compliance. You can update contact, operating address, and daily volume above.
          </p>
        </div>
        <div className="merchant-biz-footer-card__actions">
          <Link href="/merchant/application-status" className="merchant-secondary-btn">
            <FileText className="h-4 w-4 text-slate-500" />
            <span>Application Status</span>
          </Link>
          <Link href="/merchant/profile" className="merchant-secondary-btn">
            <User className="h-4 w-4 text-slate-500" />
            <span>Manage Account Profile</span>
          </Link>
          <Link href="/merchant/settings" className="merchant-secondary-btn">
            <Settings className="h-4 w-4 text-slate-500" />
            <span>Account Settings</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </section>

      {/* Edit / Resubmit Business Profile Modal */}
      {editMode && (
        <div
          className="merchant-biz-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-business-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !profileSaveMutation.isPending) {
              setEditMode(null);
              setModalError(null);
            }
          }}
        >
          <div className="merchant-biz-modal">
            <div className="merchant-biz-modal__header">
              <div className="merchant-biz-modal__header-left">
                <div className="merchant-biz-card__icon merchant-biz-card__icon--blue">
                  <Edit3 className="h-4 w-4" />
                </div>
                <div>
                  <h2 id="edit-business-modal-title" className="merchant-biz-modal__title">
                    {editMode === 'resubmit'
                      ? 'Update & Resubmit Application'
                      : 'Edit Business Details'}
                  </h2>
                  <p className="merchant-biz-modal__subtitle">
                    Update permitted operational contact, address, and daily volume details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditMode(null);
                  setModalError(null);
                }}
                disabled={profileSaveMutation.isPending}
                aria-label="Close modal"
                className="merchant-biz-modal__close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="merchant-biz-banner merchant-biz-banner--error mb-4" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onProfileSubmit)} className="merchant-biz-modal__body" noValidate>
              <div className="merchant-form-grid">
                <ModalField
                  id="modal-contactFullName"
                  label="Contact Full Name"
                  required
                  error={errors.contactFullName?.message}
                >
                  <input
                    id="modal-contactFullName"
                    {...register('contactFullName')}
                    className={inputCls(!!errors.contactFullName)}
                  />
                </ModalField>

                <ModalField
                  id="modal-contactDesignation"
                  label="Designation"
                  error={errors.contactDesignation?.message}
                >
                  <input
                    id="modal-contactDesignation"
                    {...register('contactDesignation')}
                    className={inputCls(!!errors.contactDesignation)}
                  />
                </ModalField>

                <ModalField
                  id="modal-contactPhone"
                  label="Contact Phone"
                  required
                  error={errors.contactPhone?.message}
                >
                  <input
                    id="modal-contactPhone"
                    {...register('contactPhone')}
                    type="tel"
                    className={inputCls(!!errors.contactPhone)}
                  />
                </ModalField>

                <ModalField
                  id="modal-expectedDailyVolume"
                  label="Expected Daily Volume"
                  error={errors.expectedDailyVolume?.message}
                >
                  <input
                    id="modal-expectedDailyVolume"
                    {...register('expectedDailyVolume')}
                    placeholder="e.g. 50-100 parcels/day"
                    className={inputCls(!!errors.expectedDailyVolume)}
                  />
                </ModalField>

                <ModalField
                  id="modal-streetAddress"
                  label="Street Address"
                  required
                  fullWidth
                  error={errors.streetAddress?.message}
                >
                  <input
                    id="modal-streetAddress"
                    {...register('streetAddress')}
                    className={inputCls(!!errors.streetAddress)}
                  />
                </ModalField>

                <ModalField
                  id="modal-city"
                  label="City"
                  required
                  error={errors.city?.message}
                >
                  <input
                    id="modal-city"
                    {...register('city')}
                    className={inputCls(!!errors.city)}
                  />
                </ModalField>

                <ModalField
                  id="modal-district"
                  label="District"
                  error={errors.district?.message}
                >
                  <input
                    id="modal-district"
                    {...register('district')}
                    className={inputCls(!!errors.district)}
                  />
                </ModalField>

                <ModalField
                  id="modal-postalCode"
                  label="Postal Code"
                  error={errors.postalCode?.message}
                >
                  <input
                    id="modal-postalCode"
                    {...register('postalCode')}
                    placeholder="00200"
                    inputMode="numeric"
                    maxLength={5}
                    className={inputCls(!!errors.postalCode)}
                  />
                </ModalField>
              </div>

              <div className="merchant-biz-modal__note">
                Legal entity name, business name, registration number (
                <strong>{app.businessRegistrationNumber}</strong>), and business category are verified
                by Head Office and cannot be edited here.
              </div>

              <div className="merchant-biz-modal__footer">
                <button
                  type="button"
                  onClick={() => {
                    setEditMode(null);
                    setModalError(null);
                  }}
                  disabled={profileSaveMutation.isPending}
                  className="merchant-secondary-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileSaveMutation.isPending}
                  className="merchant-biz-modal__submit"
                >
                  {profileSaveMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>{editMode === 'resubmit' ? 'Save & Resubmit' : 'Save Changes'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ModalField({
  id,
  label,
  required = false,
  fullWidth = false,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  fullWidth?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`merchant-form-field ${fullWidth ? 'merchant-form-field--full' : ''}`}>
      <label htmlFor={id} className="merchant-form-label">
        <span>{label}</span>
        {required && (
          <span className="merchant-form-label__req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error && (
        <p className="merchant-form-error" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

function inputCls(hasError: boolean): string {
  return hasError ? 'merchant-form-input merchant-form-input--error' : 'merchant-form-input';
}
