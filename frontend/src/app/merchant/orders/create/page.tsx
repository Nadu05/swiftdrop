'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Info,
  Layers,
  MapPin,
  Package,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { createOrder, getOrderQuote, OrderApiError } from '@/api/services/orders.api';
import {
  fetchMyMerchantApplications,
  listMerchantPickupLocations,
} from '@/api/services/organization.api';
import type {
  CreateOrderRequest,
  CreateOrderResponse,
  OrderQuoteRequest,
  OrderQuoteResponse,
  ParcelSize,
  PaymentMethod,
  PickupMethod,
} from '@/types/order.types';
import type {
  MerchantApplicationResponse,
  MerchantPickupLocationResponse,
} from '@/types/organization.types';

const optionalPositiveNumber = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return undefined;
  const parsed = Number(v);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const orderSchema = z.object({
  // Pickup & Handover
  pickupMethod: z.enum(['COURIER_PICKUP', 'BRANCH_DROPOFF']),
  pickupAddress: z.string().trim().min(5, 'Enter a full pickup street address (min 5 characters)'),
  pickupCity: z.string().trim().min(2, 'Pickup city is required'),
  pickupPostalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Enter a valid 5-digit postal code (e.g. 00300)'),
  pickupContactName: z.string().trim().min(2, 'Pickup contact name is required'),
  pickupContactPhone: z.string().trim().min(9, 'Enter a valid pickup contact phone number'),

  // Recipient & Delivery
  dropoffContactName: z.string().trim().min(2, 'Recipient full name is required'),
  dropoffContactPhone: z.string().trim().min(9, 'Enter a valid recipient phone number'),
  dropoffContactEmail: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .optional()
    .or(z.literal('')),
  dropoffAddress: z.string().trim().min(5, 'Enter a full delivery street address (min 5 characters)'),
  dropoffCity: z.string().trim().min(2, 'Delivery city is required'),
  dropoffPostalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'Enter a valid 5-digit postal code (e.g. 20000)'),
  deliveryInstructions: z.string().trim().optional(),

  // Parcel
  parcelDescription: z.string().trim().min(2, 'Describe the parcel contents'),
  parcelSize: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'EXTRA_LARGE']),
  weightKg: z
    .number({ message: 'Enter a valid parcel weight in kg' })
    .min(0.01, 'Weight must be at least 0.01 kg')
    .max(500, 'Weight cannot exceed 500 kg'),
  declaredValue: z
    .number({ message: 'Enter a valid declared value' })
    .min(0, 'Declared value cannot be negative')
    .optional(),
  fragile: z.boolean().optional(),

  // Payment
  paymentMethod: z.enum(['COD', 'PREPAID']),
  codAmount: z
    .number({ message: 'Enter a valid COD amount' })
    .min(0, 'COD amount cannot be negative')
    .optional(),
});

type OrderFormValues = z.infer<typeof orderSchema>;

const PARCEL_SIZE_OPTIONS: Array<{
  value: ParcelSize;
  label: string;
  range: string;
}> = [
  { value: 'SMALL', label: 'Small', range: 'Up to 1 kg' },
  { value: 'MEDIUM', label: 'Medium', range: '1 – 5 kg' },
  { value: 'LARGE', label: 'Large', range: '5 – 15 kg' },
  { value: 'EXTRA_LARGE', label: 'Extra Large', range: '15 kg+' },
];

const PICKUP_METHOD_OPTIONS: Array<{
  value: PickupMethod;
  label: string;
  desc: string;
}> = [
  {
    value: 'COURIER_PICKUP',
    label: 'Courier Pickup',
    desc: 'SwiftDrop courier collects from your pickup address',
  },
  {
    value: 'BRANCH_DROPOFF',
    label: 'Branch Drop-off',
    desc: 'Hand over directly at your assigned origin branch',
  },
];

const PAYMENT_METHOD_OPTIONS: Array<{
  value: PaymentMethod;
  label: string;
  desc: string;
}> = [
  {
    value: 'COD',
    label: 'Cash on Delivery (COD)',
    desc: 'Courier collects cash from recipient at handover',
  },
  {
    value: 'PREPAID',
    label: 'Prepaid Settlement',
    desc: 'Paid online prior to dispatch confirmation',
  },
];

const PARCEL_SIZE_LABELS: Record<ParcelSize, string> = {
  SMALL: 'Small (≤ 1 kg)',
  MEDIUM: 'Medium (1–5 kg)',
  LARGE: 'Large (5–15 kg)',
  EXTRA_LARGE: 'Extra Large (15 kg+)',
};

const FORM_ID = 'merchant-create-order-form';

export default function MerchantCreateOrderPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const [successOrder, setSuccessOrder] = useState<CreateOrderResponse | null>(null);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [selectedPickupId, setSelectedPickupId] = useState<string>('custom');
  const [activeQuote, setActiveQuote] = useState<OrderQuoteResponse | null>(null);

  const didInitDefaultPickup = useRef(false);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const { data: applications = [], isLoading: appsLoading } = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const approvedApp = applications.find((a) => a.status === 'APPROVED') || null;
  const isApproved = Boolean(approvedApp);
  const latestApp = approvedApp || applications[0] || null;

  const { data: pickupLocations = [] } = useQuery<MerchantPickupLocationResponse[]>({
    queryKey: ['merchant', 'pickup-locations', user?.userId],
    queryFn: listMerchantPickupLocations,
    enabled: !!user?.userId && isApproved,
    retry: false,
  });

  const activePickupLocations = useMemo(
    () => pickupLocations.filter((l) => l.active),
    [pickupLocations]
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    setError,
    formState: { errors },
    reset,
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      pickupMethod: 'COURIER_PICKUP',
      pickupAddress: '',
      pickupCity: '',
      pickupPostalCode: '',
      pickupContactName: '',
      pickupContactPhone: '',
      dropoffContactName: '',
      dropoffContactPhone: '',
      dropoffContactEmail: '',
      dropoffAddress: '',
      dropoffCity: '',
      dropoffPostalCode: '',
      deliveryInstructions: '',
      parcelDescription: '',
      parcelSize: 'MEDIUM',
      weightKg: 1,
      fragile: false,
      paymentMethod: 'COD',
    },
  });

  const pickupMethod = watch('pickupMethod');
  const paymentMethod = watch('paymentMethod');
  const watchedPickupCity = watch('pickupCity');
  const watchedPickupPostal = watch('pickupPostalCode');
  const watchedDropoffCity = watch('dropoffCity');
  const watchedDropoffPostal = watch('dropoffPostalCode');
  const watchedParcelSize = watch('parcelSize');
  const watchedWeightKg = watch('weightKg');
  const watchedFragile = watch('fragile');
  const watchedCodAmount = watch('codAmount');
  const watchedDeclaredValue = watch('declaredValue');

  const applyPickupLocation = (loc: MerchantPickupLocationResponse, shouldValidate: boolean) => {
    const fullAddress = [loc.addressLine1, loc.addressLine2].filter(Boolean).join(', ');
    setValue('pickupAddress', fullAddress, { shouldValidate });
    setValue('pickupCity', loc.city, { shouldValidate });
    setValue('pickupPostalCode', loc.postalCode, { shouldValidate });
    setValue('pickupContactName', loc.contactPerson, { shouldValidate });
    setValue('pickupContactPhone', loc.contactPhone, { shouldValidate });
  };

  useEffect(() => {
    if (didInitDefaultPickup.current || activePickupLocations.length === 0) return;
    const defaultLoc = activePickupLocations.find((l) => l.default);
    if (!defaultLoc) return;
    didInitDefaultPickup.current = true;
    if (!getValues('pickupAddress')?.trim()) {
      setSelectedPickupId(String(defaultLoc.id));
      applyPickupLocation(defaultLoc, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePickupLocations]);

  // Clear cached quote whenever key pricing parameters change
  useEffect(() => {
    setActiveQuote(null);
  }, [watchedPickupPostal, watchedDropoffPostal, watchedParcelSize, watchedWeightKg]);

  const quoteMutation = useMutation({
    mutationFn: (payload: OrderQuoteRequest) => getOrderQuote(payload),
    onSuccess: (quote) => {
      setActiveQuote(quote);
    },
  });

  const handleManualPickupEdit = () => {
    if (selectedPickupId !== 'custom') {
      setSelectedPickupId('custom');
    }
  };

  const handleCalculateRate = async () => {
    quoteMutation.reset();
    const valid = await trigger([
      'pickupAddress',
      'pickupPostalCode',
      'dropoffAddress',
      'dropoffPostalCode',
      'parcelSize',
      'weightKg',
    ]);
    if (!valid) return;
    const vals = getValues();
    quoteMutation.mutate({
      pickupAddress: vals.pickupAddress.trim(),
      pickupPostalCode: vals.pickupPostalCode.trim(),
      dropoffAddress: vals.dropoffAddress.trim(),
      dropoffPostalCode: vals.dropoffPostalCode.trim(),
      parcelSize: vals.parcelSize,
      weightKg: vals.weightKg,
    });
  };

  const handlePickupSelectionChange = (value: string) => {
    setSelectedPickupId(value);
    if (value === 'custom') return;
    const found = activePickupLocations.find((l) => String(l.id) === value);
    if (found) {
      applyPickupLocation(found, true);
    }
  };

  const handleFillFromBusinessAddress = () => {
    if (!approvedApp?.businessAddress) return;
    setSelectedPickupId('custom');
    setValue('pickupAddress', approvedApp.businessAddress.street || '', { shouldValidate: true });
    setValue('pickupCity', approvedApp.businessAddress.city || '', { shouldValidate: true });
    if (/^\d{5}$/.test(approvedApp.businessAddress.postalCode || '')) {
      setValue('pickupPostalCode', approvedApp.businessAddress.postalCode, {
        shouldValidate: true,
      });
    }
    setValue(
      'pickupContactName',
      approvedApp.contactPerson?.fullName || approvedApp.businessName || '',
      { shouldValidate: true }
    );
    setValue('pickupContactPhone', approvedApp.contactPerson?.phone || '', {
      shouldValidate: true,
    });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateOrderRequest) => createOrder(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
      setSuccessOrder(data);
      setCopiedTracking(false);
      setActiveQuote(null);
      setSelectedPickupId('custom');
      didInitDefaultPickup.current = false;
      reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (err) => {
      if (err instanceof OrderApiError && err.fieldErrors) {
        const knownFields = new Set(Object.keys(orderSchema.shape));
        for (const [field, message] of Object.entries(err.fieldErrors)) {
          if (knownFields.has(field)) {
            setError(field as keyof OrderFormValues, { type: 'server', message });
          }
        }
      }
      requestAnimationFrame(() => {
        errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    },
  });

  const onSubmit = (values: OrderFormValues) => {
    const payload: CreateOrderRequest = {
      orderSourceType: 'MERCHANT',
      pickupMethod: values.pickupMethod,
      paymentMethod: values.paymentMethod,
      codAmount:
        values.paymentMethod === 'COD' && typeof values.codAmount === 'number'
          ? values.codAmount
          : undefined,
      quoteReference: activeQuote?.quoteReference || undefined,
      pickupAddress: values.pickupAddress.trim(),
      pickupCity: values.pickupCity.trim(),
      pickupPostalCode: values.pickupPostalCode.trim(),
      pickupContactName: values.pickupContactName.trim(),
      pickupContactPhone: values.pickupContactPhone.trim(),
      dropoffAddress: values.dropoffAddress.trim(),
      dropoffCity: values.dropoffCity.trim(),
      dropoffPostalCode: values.dropoffPostalCode.trim(),
      dropoffContactName: values.dropoffContactName.trim(),
      dropoffContactPhone: values.dropoffContactPhone.trim(),
      dropoffContactEmail: values.dropoffContactEmail?.trim() || undefined,
      parcelDescription: values.parcelDescription.trim(),
      parcelSize: values.parcelSize,
      weightKg: values.weightKg,
      fragile: Boolean(values.fragile),
      declaredValue:
        typeof values.declaredValue === 'number' ? values.declaredValue : undefined,
      deliveryInstructions: values.deliveryInstructions?.trim() || undefined,
    };
    createMutation.mutate(payload);
  };

  const onInvalid = (fieldErrors: FieldErrors<OrderFormValues>) => {
    const firstKey = Object.keys(fieldErrors)[0];
    if (!firstKey) return;
    const el = document.getElementById(`field-${firstKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus?.();
    }
  };

  const handleCopyTracking = async (trackingNumber: string) => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopiedTracking(true);
      setTimeout(() => setCopiedTracking(false), 2000);
    } catch {
      // Ignore clipboard failures without showing false confirmation
    }
  };

  // Loading approval verification state
  if (appsLoading) {
    return (
      <div className="merchant-dashboard merchant-dashboard--narrow">
        <div className="merchant-surface-card merchant-state-panel">
          <div className="merchant-state-panel__icon">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
          <h2 className="merchant-state-panel__title">Verifying Merchant Permissions…</h2>
          <p className="merchant-state-panel__desc">
            Checking your merchant approval status and saved pickup hubs before opening the booking
            workspace.
          </p>
        </div>
      </div>
    );
  }

  // Restricted (unapproved) merchant state
  if (!isApproved) {
    const status = latestApp?.status;
    const isWarningState = status === 'PENDING' || status === 'MORE_INFORMATION_REQUIRED';
    const restrictionMessage =
      status === 'PENDING'
        ? 'Your merchant application is currently awaiting Head Office approval. Order creation unlocks automatically once approved.'
        : status === 'MORE_INFORMATION_REQUIRED'
          ? 'Additional business documentation or updates were requested by Head Office before order creation can be enabled.'
          : status === 'SUSPENDED'
            ? 'Your merchant account is currently suspended. Order creation is temporarily disabled until reinstated.'
            : status === 'TERMINATED'
              ? 'Your merchant partnership has been terminated. Please contact SwiftDrop Head Office for assistance.'
              : status === 'REJECTED'
                ? `Your merchant application was rejected.${latestApp?.rejectionReason ? ` Reason: ${latestApp.rejectionReason}` : ' Review details on your application status page.'}`
                : 'Complete your merchant partner registration to start booking commercial deliveries.';

    return (
      <div className="merchant-dashboard merchant-dashboard--narrow">
        <div
          className={`merchant-surface-card merchant-onboarding-card ${
            isWarningState
              ? 'merchant-onboarding-card--warning'
              : 'merchant-onboarding-card--danger'
          }`}
        >
          <div className="merchant-onboarding-card__layout">
            <div
              className={`merchant-onboarding-card__icon ${
                isWarningState
                  ? 'merchant-onboarding-card__icon--warning'
                  : 'merchant-onboarding-card__icon--danger'
              }`}
            >
              {isWarningState ? (
                <Clock className="h-6 w-6" />
              ) : (
                <AlertTriangle className="h-6 w-6" />
              )}
            </div>
            <div className="merchant-onboarding-card__body">
              <div className="merchant-onboarding-card__top">
                <span className="merchant-onboarding-card__eyebrow">
                  {status ? `Account Status: ${status.replace(/_/g, ' ')}` : 'Registration Required'}
                </span>
              </div>
              <h1 className="merchant-onboarding-card__title">Order Creation Restricted</h1>
              <p className="merchant-onboarding-card__desc">{restrictionMessage}</p>
              <div className="merchant-onboarding-card__actions">
                <Link href="/merchant/dashboard" className="merchant-secondary-btn">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Dashboard</span>
                </Link>
                {latestApp ? (
                  <Link href="/merchant/application-status" className="merchant-primary-btn">
                    <span>View Application Status</span>
                  </Link>
                ) : (
                  <Link href="/merchant-register" className="merchant-primary-btn">
                    <span>Complete Registration</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Success confirmation state
  if (successOrder) {
    return (
      <div className="merchant-create-page">
        <div className="merchant-success-card">
          <div className="merchant-success-card__icon">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h1 className="merchant-success-card__title">Delivery Order Created!</h1>
            <p className="merchant-success-card__subtitle">
              Your merchant shipment has been booked with the SwiftDrop Order Service and is ready
              for fulfillment.
            </p>
          </div>

          <div className="merchant-success-grid">
            <div className="merchant-success-grid__full">
              <span className="merchant-success-grid__label">Tracking Number</span>
              <div className="merchant-success-grid__tracking">
                <span className="merchant-success-grid__tracking-code">
                  {successOrder.trackingNumber}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyTracking(successOrder.trackingNumber)}
                  className="merchant-prefill-btn"
                  title="Copy tracking number"
                >
                  {copiedTracking ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <span className="merchant-success-grid__label">Order ID</span>
              <span className="merchant-success-grid__value">#{successOrder.id}</span>
            </div>

            <div>
              <span className="merchant-success-grid__label">Status</span>
              <span className="merchant-status-badge merchant-status-badge--created mt-1">
                {successOrder.statusLabel || successOrder.status}
              </span>
            </div>

            <div>
              <span className="merchant-success-grid__label">Route</span>
              <span className="merchant-success-grid__value">
                {successOrder.originBranchName || successOrder.pickupCity || 'Origin'} →{' '}
                {successOrder.destinationBranchName || successOrder.dropoffCity || 'Destination'}
              </span>
            </div>

            <div>
              <span className="merchant-success-grid__label">Payment Method</span>
              <span className="merchant-success-grid__value">
                {successOrder.paymentMethod === 'COD'
                  ? 'Cash on Delivery (COD)'
                  : successOrder.paymentMethod || 'Prepaid'}
              </span>
            </div>

            <div className="merchant-success-grid__divider">
              <div>
                <span className="merchant-success-grid__label">Estimated Delivery Fee</span>
                <span className="merchant-success-grid__value" style={{ fontSize: '1.15rem' }}>
                  {successOrder.currency || 'LKR'}{' '}
                  {Number(successOrder.deliveryFee ?? 0).toLocaleString()}
                </span>
              </div>
              {typeof successOrder.codAmount === 'number' && successOrder.codAmount > 0 && (
                <div style={{ textAlign: 'right' }}>
                  <span className="merchant-success-grid__label">COD to Collect</span>
                  <span className="merchant-success-grid__value">
                    {successOrder.currency || 'LKR'} {Number(successOrder.codAmount).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="merchant-success-actions">
            <Link
              href={`/merchant/tracking?trackingNumber=${encodeURIComponent(successOrder.trackingNumber)}`}
              className="merchant-primary-btn"
            >
              <Compass className="h-4 w-4" />
              <span>Track Parcel</span>
            </Link>
            <Link href={`/merchant/orders/${successOrder.id}`} className="merchant-secondary-btn">
              <Package className="h-4 w-4" />
              <span>View Order Details</span>
            </Link>
            <button
              type="button"
              onClick={() => setSuccessOrder(null)}
              className="merchant-secondary-btn"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Create Another Order</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasPickupSummary = Boolean(watchedPickupCity?.trim() || watchedPickupPostal?.trim());
  const hasDropoffSummary = Boolean(watchedDropoffCity?.trim() || watchedDropoffPostal?.trim());

  return (
    <div className="merchant-create-page">
      {/* Page Header */}
      <header className="merchant-create-header">
        <div className="merchant-create-header__left">
          <Link
            href="/merchant/orders"
            aria-label="Back to merchant orders"
            className="merchant-create-back-btn"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="merchant-create-title">Create Delivery Order</h1>
            <p className="merchant-create-subtitle">
              Book a new merchant shipment with instant rate estimation, hub routing, and live
              tracking.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Link href="/merchant/orders/bulk" className="merchant-bulk-btn merchant-bulk-btn--secondary">
            <Layers className="h-4 w-4" />
            <span>Bulk Orders</span>
          </Link>
          {approvedApp && (
            <div className="merchant-create-header__badge">
              <span className="merchant-create-header__badge-dot" aria-hidden="true" />
              <span>{approvedApp.businessName}</span>
            </div>
          )}
        </div>
      </header>

      {/* Server Error Alert */}
      {createMutation.isError && (
        <div
          ref={errorBannerRef}
          role="alert"
          className="merchant-create-alert merchant-create-alert--error"
        >
          <AlertTriangle className="h-5 w-5 merchant-create-alert__icon" />
          <div>
            <span className="merchant-create-alert__title">Unable to create delivery order</span>
            <span>
              {(createMutation.error as Error)?.message ||
                'Please verify the highlighted fields and try again.'}
            </span>
          </div>
        </div>
      )}

      {/* 2-Column Workspace: Form Left + Sticky Live Summary Right */}
      <div className="merchant-create-layout">
        <form
          id={FORM_ID}
          onSubmit={handleSubmit(onSubmit, onInvalid)}
          className="merchant-create-main"
          noValidate
        >
          {/* Step 1: Pickup & Handover Details */}
          <SectionCard
            step="Step 1 of 4"
            title="Pickup & Origin Details"
            subtitle="Choose handover method and where the parcel starts its journey"
            icon={MapPin}
            tone="indigo"
          >
            {/* Handover Method Selector */}
            <div className="merchant-form-field" style={{ marginBottom: '1.15rem' }}>
              <span className="merchant-form-label">Handover Method</span>
              <div className="merchant-choice-grid" role="radiogroup" aria-label="Handover method">
                {PICKUP_METHOD_OPTIONS.map((opt) => {
                  const active = pickupMethod === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setValue('pickupMethod', opt.value, { shouldValidate: true })}
                      className={`merchant-choice-card ${active ? 'merchant-choice-card--active' : ''}`}
                    >
                      <div className="merchant-choice-card__top">
                        <span className="merchant-choice-card__title">{opt.label}</span>
                        <span className="merchant-choice-card__radio" aria-hidden="true" />
                      </div>
                      <span className="merchant-choice-card__desc">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Saved Pickup Location Selector / Business Address Prefill */}
            <div className="merchant-pickup-banner">
              <div className="merchant-pickup-banner__top">
                <label htmlFor="savedPickupLocation" className="merchant-pickup-banner__label">
                  <Building2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Saved Pickup Location</span>
                </label>
                <Link href="/merchant/pickup-locations" className="merchant-pickup-banner__link">
                  Manage Locations →
                </Link>
              </div>

              {activePickupLocations.length > 0 ? (
                <select
                  id="savedPickupLocation"
                  value={selectedPickupId}
                  onChange={(e) => handlePickupSelectionChange(e.target.value)}
                  className="merchant-form-select"
                >
                  {activePickupLocations.map((loc) => (
                    <option key={loc.id} value={String(loc.id)}>
                      {loc.locationName} — {loc.city} ({loc.postalCode})
                      {loc.default ? ' [Default]' : ''}
                    </option>
                  ))}
                  <option value="custom">Custom pickup address</option>
                </select>
              ) : (
                <div className="merchant-pickup-banner__empty">
                  <p className="merchant-pickup-banner__empty-text">
                    No saved pickup locations yet. Enter your origin address below or prefill from
                    your registered business profile.
                  </p>
                  {approvedApp?.businessAddress && (
                    <button
                      type="button"
                      onClick={handleFillFromBusinessAddress}
                      className="merchant-prefill-btn"
                    >
                      <Building2 className="h-3.5 w-3.5 text-blue-600" />
                      <span>Fill from Business Profile</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="merchant-form-grid">
              <FormField
                id="field-pickupAddress"
                label="Pickup Street Address"
                required
                fullWidth
                error={errors.pickupAddress?.message}
              >
                <input
                  id="field-pickupAddress"
                  {...register('pickupAddress', { onChange: handleManualPickupEdit })}
                  placeholder="123 Galle Road, Colombo 03"
                  aria-invalid={!!errors.pickupAddress}
                  className={fieldInputCls(!!errors.pickupAddress)}
                />
              </FormField>

              <FormField
                id="field-pickupCity"
                label="Pickup City"
                required
                error={errors.pickupCity?.message}
              >
                <input
                  id="field-pickupCity"
                  {...register('pickupCity', { onChange: handleManualPickupEdit })}
                  placeholder="Colombo"
                  aria-invalid={!!errors.pickupCity}
                  className={fieldInputCls(!!errors.pickupCity)}
                />
              </FormField>

              <FormField
                id="field-pickupPostalCode"
                label="Postal Code"
                required
                hint="5-digit Sri Lanka postal code"
                error={errors.pickupPostalCode?.message}
              >
                <input
                  id="field-pickupPostalCode"
                  {...register('pickupPostalCode', { onChange: handleManualPickupEdit })}
                  placeholder="00300"
                  inputMode="numeric"
                  maxLength={5}
                  aria-invalid={!!errors.pickupPostalCode}
                  className={fieldInputCls(!!errors.pickupPostalCode)}
                />
              </FormField>

              <FormField
                id="field-pickupContactName"
                label="Dispatch Contact Name"
                required
                error={errors.pickupContactName?.message}
              >
                <input
                  id="field-pickupContactName"
                  {...register('pickupContactName', { onChange: handleManualPickupEdit })}
                  placeholder="Warehouse manager or staff name"
                  aria-invalid={!!errors.pickupContactName}
                  className={fieldInputCls(!!errors.pickupContactName)}
                />
              </FormField>

              <FormField
                id="field-pickupContactPhone"
                label="Dispatch Contact Phone"
                required
                error={errors.pickupContactPhone?.message}
              >
                <input
                  id="field-pickupContactPhone"
                  {...register('pickupContactPhone', { onChange: handleManualPickupEdit })}
                  type="tel"
                  placeholder="+94 11 234 5678"
                  aria-invalid={!!errors.pickupContactPhone}
                  className={fieldInputCls(!!errors.pickupContactPhone)}
                />
              </FormField>
            </div>
          </SectionCard>

          {/* Step 2: Recipient & Destination */}
          <SectionCard
            step="Step 2 of 4"
            title="Recipient & Delivery Destination"
            subtitle="Customer contact information and final drop-off address"
            icon={Truck}
            tone="emerald"
          >
            <div className="merchant-form-grid">
              <FormField
                id="field-dropoffContactName"
                label="Recipient Full Name"
                required
                error={errors.dropoffContactName?.message}
              >
                <input
                  id="field-dropoffContactName"
                  {...register('dropoffContactName')}
                  placeholder="Kamal Perera"
                  aria-invalid={!!errors.dropoffContactName}
                  className={fieldInputCls(!!errors.dropoffContactName)}
                />
              </FormField>

              <FormField
                id="field-dropoffContactPhone"
                label="Recipient Phone Number"
                required
                error={errors.dropoffContactPhone?.message}
              >
                <input
                  id="field-dropoffContactPhone"
                  {...register('dropoffContactPhone')}
                  type="tel"
                  placeholder="+94 77 123 4567"
                  aria-invalid={!!errors.dropoffContactPhone}
                  className={fieldInputCls(!!errors.dropoffContactPhone)}
                />
              </FormField>

              <FormField
                id="field-dropoffContactEmail"
                label="Recipient Email"
                optional
                fullWidth
                hint="Used for automated tracking & delivery notifications"
                error={errors.dropoffContactEmail?.message}
              >
                <input
                  id="field-dropoffContactEmail"
                  {...register('dropoffContactEmail')}
                  type="email"
                  placeholder="recipient@example.com"
                  aria-invalid={!!errors.dropoffContactEmail}
                  className={fieldInputCls(!!errors.dropoffContactEmail)}
                />
              </FormField>
            </div>

            <div className="merchant-form-subhead">
              <User className="h-3.5 w-3.5" />
              <span>Destination Address</span>
            </div>

            <div className="merchant-form-grid">
              <FormField
                id="field-dropoffAddress"
                label="Delivery Street Address"
                required
                fullWidth
                error={errors.dropoffAddress?.message}
              >
                <input
                  id="field-dropoffAddress"
                  {...register('dropoffAddress')}
                  placeholder="456 Peradeniya Road, Kandy"
                  aria-invalid={!!errors.dropoffAddress}
                  className={fieldInputCls(!!errors.dropoffAddress)}
                />
              </FormField>

              <FormField
                id="field-dropoffCity"
                label="Delivery City"
                required
                error={errors.dropoffCity?.message}
              >
                <input
                  id="field-dropoffCity"
                  {...register('dropoffCity')}
                  placeholder="Kandy"
                  aria-invalid={!!errors.dropoffCity}
                  className={fieldInputCls(!!errors.dropoffCity)}
                />
              </FormField>

              <FormField
                id="field-dropoffPostalCode"
                label="Postal Code"
                required
                hint="5-digit Sri Lanka postal code"
                error={errors.dropoffPostalCode?.message}
              >
                <input
                  id="field-dropoffPostalCode"
                  {...register('dropoffPostalCode')}
                  placeholder="20000"
                  inputMode="numeric"
                  maxLength={5}
                  aria-invalid={!!errors.dropoffPostalCode}
                  className={fieldInputCls(!!errors.dropoffPostalCode)}
                />
              </FormField>

              <FormField
                id="field-deliveryInstructions"
                label="Delivery Instructions"
                optional
                fullWidth
                error={errors.deliveryInstructions?.message}
              >
                <textarea
                  id="field-deliveryInstructions"
                  {...register('deliveryInstructions')}
                  rows={2}
                  placeholder="Leave at security desk, call recipient 15 minutes before arrival…"
                  className="merchant-form-textarea"
                />
              </FormField>
            </div>
          </SectionCard>

          {/* Step 3: Parcel Specifications */}
          <SectionCard
            step="Step 3 of 4"
            title="Parcel Specifications"
            subtitle="Contents, size tier, weight, declared value, and special handling"
            icon={Package}
            tone="amber"
          >
            <div className="merchant-form-grid">
              <FormField
                id="field-parcelDescription"
                label="Parcel Contents Description"
                required
                fullWidth
                error={errors.parcelDescription?.message}
              >
                <input
                  id="field-parcelDescription"
                  {...register('parcelDescription')}
                  placeholder="e.g. Wireless Headphones, Cotton Apparel, Legal Documents"
                  aria-invalid={!!errors.parcelDescription}
                  className={fieldInputCls(!!errors.parcelDescription)}
                />
              </FormField>

              {/* Visual Parcel Size Tier Selector */}
              <div className="merchant-form-field merchant-form-field--full">
                <span className="merchant-form-label">
                  Parcel Size Tier <span className="merchant-form-label__req">*</span>
                </span>
                <div
                  className="merchant-choice-grid merchant-choice-grid--4"
                  role="radiogroup"
                  aria-label="Parcel size tier"
                >
                  {PARCEL_SIZE_OPTIONS.map((opt) => {
                    const active = watchedParcelSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setValue('parcelSize', opt.value, { shouldValidate: true })}
                        className={`merchant-choice-card ${active ? 'merchant-choice-card--active' : ''}`}
                      >
                        <div className="merchant-choice-card__top">
                          <span className="merchant-choice-card__title">{opt.label}</span>
                          <span className="merchant-choice-card__radio" aria-hidden="true" />
                        </div>
                        <span className="merchant-choice-card__desc">{opt.range}</span>
                      </button>
                    );
                  })}
                </div>
                {errors.parcelSize?.message && (
                  <p className="merchant-form-error">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>{errors.parcelSize.message}</span>
                  </p>
                )}
              </div>

              <FormField
                id="field-weightKg"
                label="Actual Weight"
                required
                hint="0.01 kg – 500 kg"
                error={errors.weightKg?.message}
              >
                <div className="merchant-input-adornment">
                  <input
                    id="field-weightKg"
                    {...register('weightKg', { setValueAs: optionalPositiveNumber })}
                    type="number"
                    step="0.1"
                    min="0.01"
                    max="500"
                    placeholder="1.5"
                    aria-invalid={!!errors.weightKg}
                    className={`${fieldInputCls(!!errors.weightKg)} merchant-form-input--with-suffix`}
                  />
                  <span className="merchant-input-adornment__suffix">kg</span>
                </div>
              </FormField>

              <FormField
                id="field-declaredValue"
                label="Declared Value"
                optional
                hint="For high-value parcel handling records"
                error={errors.declaredValue?.message}
              >
                <div className="merchant-input-adornment">
                  <span className="merchant-input-adornment__prefix">LKR</span>
                  <input
                    id="field-declaredValue"
                    {...register('declaredValue', { setValueAs: optionalPositiveNumber })}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    aria-invalid={!!errors.declaredValue}
                    className={`${fieldInputCls(!!errors.declaredValue)} merchant-form-input--with-prefix`}
                  />
                </div>
              </FormField>

              {/* Fragile Handling Toggle Card */}
              <div className="merchant-form-field merchant-form-field--full">
                <label
                  htmlFor="field-fragile"
                  className={`merchant-toggle-card ${watchedFragile ? 'merchant-toggle-card--active' : ''}`}
                >
                  <div className="merchant-toggle-card__left">
                    <input
                      id="field-fragile"
                      {...register('fragile')}
                      type="checkbox"
                      className="merchant-toggle-card__checkbox"
                    />
                    <div>
                      <span className="merchant-toggle-card__title">Fragile Handling Required</span>
                      <span className="merchant-toggle-card__desc">
                        Flag this parcel for hub sorters and couriers to handle with extra care
                      </span>
                    </div>
                  </div>
                  {watchedFragile && <span className="merchant-toggle-card__pill">Fragile</span>}
                </label>
              </div>
            </div>
          </SectionCard>

          {/* Step 4: Payment & Settlement */}
          <SectionCard
            step="Step 4 of 4"
            title="Payment & COD Settlement"
            subtitle="Select how delivery charges and goods value are settled"
            icon={CreditCard}
            tone="cyan"
          >
            <div className="merchant-form-grid">
              <div className="merchant-form-field merchant-form-field--full">
                <span className="merchant-form-label">
                  Payment Method <span className="merchant-form-label__req">*</span>
                </span>
                <div className="merchant-choice-grid" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHOD_OPTIONS.map((opt) => {
                    const active = paymentMethod === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setValue('paymentMethod', opt.value, { shouldValidate: true })}
                        className={`merchant-choice-card ${active ? 'merchant-choice-card--active' : ''}`}
                      >
                        <div className="merchant-choice-card__top">
                          <span className="merchant-choice-card__title">{opt.label}</span>
                          <span className="merchant-choice-card__radio" aria-hidden="true" />
                        </div>
                        <span className="merchant-choice-card__desc">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === 'COD' ? (
                <FormField
                  id="field-codAmount"
                  label="COD Collection Amount"
                  optional
                  fullWidth
                  hint="Total cash amount the courier should collect from the recipient upon delivery"
                  error={errors.codAmount?.message}
                >
                  <div className="merchant-input-adornment">
                    <span className="merchant-input-adornment__prefix">LKR</span>
                    <input
                      id="field-codAmount"
                      {...register('codAmount', { setValueAs: optionalPositiveNumber })}
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0.00"
                      aria-invalid={!!errors.codAmount}
                      className={`${fieldInputCls(!!errors.codAmount)} merchant-form-input--with-prefix`}
                    />
                  </div>
                </FormField>
              ) : (
                <div className="merchant-form-field merchant-form-field--full">
                  <div className="merchant-create-alert merchant-create-alert--info">
                    <Info className="h-4 w-4 merchant-create-alert__icon" />
                    <div>
                      <span className="merchant-create-alert__title">Prepaid Booking Flow</span>
                      <span>
                        Prepaid orders are created in <strong>Pending Payment</strong> state until a
                        verified online payment confirmation is recorded.
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Bottom Form Footer Bar (great for mobile & linear flow) */}
          <div className="merchant-form-footer">
            <span className="merchant-form-footer__note">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Authoritative hub routing &amp; fee verified by Order Service</span>
            </span>
            <div className="merchant-form-footer__actions">
              <Link href="/merchant/orders" className="merchant-cancel-btn">
                Cancel
              </Link>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="merchant-submit-btn"
              >
                {createMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Creating Order…</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4" />
                    <span>Create Delivery Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Sticky Right Column: Live Order Summary & Rate Estimator */}
        <aside className="merchant-summary-aside" aria-label="Live order summary and rate estimator">
          <div className="merchant-summary-card">
            <div className="merchant-summary-card__head">
              <span className="merchant-summary-card__eyebrow">Shipment Preview</span>
              <h2 className="merchant-summary-card__title">Order Summary &amp; Rate</h2>
            </div>

            <div className="merchant-summary-card__body">
              {/* Live Route Summary */}
              <div className="merchant-summary-route">
                <div className="merchant-summary-route__row">
                  <span
                    className="merchant-summary-route__dot merchant-summary-route__dot--pickup"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="merchant-summary-route__label">Origin Pickup</span>
                    <span
                      className={`merchant-summary-route__value ${
                        !hasPickupSummary ? 'merchant-summary-route__placeholder' : ''
                      }`}
                    >
                      {hasPickupSummary
                        ? `${watchedPickupCity?.trim() || 'City pending'}${
                            watchedPickupPostal?.trim() ? ` (${watchedPickupPostal.trim()})` : ''
                          }`
                        : 'Enter pickup city & postal code'}
                    </span>
                  </div>
                </div>

                <div className="merchant-summary-route__row">
                  <span
                    className="merchant-summary-route__dot merchant-summary-route__dot--dropoff"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="merchant-summary-route__label">Destination Drop-off</span>
                    <span
                      className={`merchant-summary-route__value ${
                        !hasDropoffSummary ? 'merchant-summary-route__placeholder' : ''
                      }`}
                    >
                      {hasDropoffSummary
                        ? `${watchedDropoffCity?.trim() || 'City pending'}${
                            watchedDropoffPostal?.trim() ? ` (${watchedDropoffPostal.trim()})` : ''
                          }`
                        : 'Enter delivery city & postal code'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Parcel & Payment Specs */}
              <div className="merchant-summary-specs">
                <div className="merchant-summary-spec-row">
                  <span className="merchant-summary-spec-row__key">Handover</span>
                  <span className="merchant-summary-spec-row__val">
                    {pickupMethod === 'BRANCH_DROPOFF' ? 'Branch Drop-off' : 'Courier Pickup'}
                  </span>
                </div>
                <div className="merchant-summary-spec-row">
                  <span className="merchant-summary-spec-row__key">Parcel Tier</span>
                  <span className="merchant-summary-spec-row__val">
                    {PARCEL_SIZE_LABELS[watchedParcelSize]}
                  </span>
                </div>
                <div className="merchant-summary-spec-row">
                  <span className="merchant-summary-spec-row__key">Weight</span>
                  <span className="merchant-summary-spec-row__val">
                    {typeof watchedWeightKg === 'number' && !Number.isNaN(watchedWeightKg)
                      ? `${watchedWeightKg} kg`
                      : '—'}
                  </span>
                </div>
                <div className="merchant-summary-spec-row">
                  <span className="merchant-summary-spec-row__key">Handling</span>
                  <span className="merchant-summary-spec-row__val">
                    {watchedFragile ? 'Fragile Care' : 'Standard'}
                  </span>
                </div>
                <div className="merchant-summary-spec-row">
                  <span className="merchant-summary-spec-row__key">Payment</span>
                  <span className="merchant-summary-spec-row__val">
                    {paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid'}
                  </span>
                </div>
                {paymentMethod === 'COD' &&
                  typeof watchedCodAmount === 'number' &&
                  watchedCodAmount > 0 && (
                    <div className="merchant-summary-spec-row">
                      <span className="merchant-summary-spec-row__key">COD Collect</span>
                      <span className="merchant-summary-spec-row__val">
                        LKR {watchedCodAmount.toLocaleString()}
                      </span>
                    </div>
                  )}
                {typeof watchedDeclaredValue === 'number' && watchedDeclaredValue > 0 && (
                  <div className="merchant-summary-spec-row">
                    <span className="merchant-summary-spec-row__key">Declared Value</span>
                    <span className="merchant-summary-spec-row__val">
                      LKR {watchedDeclaredValue.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              {/* Delivery Rate Quote & Coverage Check */}
              <div className="merchant-quote-box">
                <button
                  type="button"
                  onClick={handleCalculateRate}
                  disabled={quoteMutation.isPending}
                  className="merchant-quote-btn"
                >
                  {quoteMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Calculating Rate…</span>
                    </>
                  ) : (
                    <>
                      <Calculator className="h-4 w-4" />
                      <span>{activeQuote ? 'Recalculate Delivery Rate' : 'Calculate Delivery Rate'}</span>
                    </>
                  )}
                </button>

                {quoteMutation.isError && (
                  <div
                    role="alert"
                    className="merchant-create-alert merchant-create-alert--error"
                    style={{ padding: '0.7rem 0.85rem', fontSize: '0.76rem' }}
                  >
                    <AlertTriangle className="h-4 w-4 merchant-create-alert__icon" />
                    <span>
                      {(quoteMutation.error as Error)?.message ||
                        'Could not calculate quote for the entered postal codes.'}
                    </span>
                  </div>
                )}

                {activeQuote ? (
                  <div className="merchant-quote-result">
                    <div className="merchant-quote-result__top">
                      <div>
                        <span className="merchant-quote-result__label">Estimated Fee</span>
                        <span className="merchant-quote-result__fee">
                          {activeQuote.currency || 'LKR'}{' '}
                          {Number(activeQuote.estimatedFee ?? 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="merchant-quote-result__badges">
                        {activeQuote.sameBranch && (
                          <span className="merchant-quote-pill merchant-quote-pill--green">
                            Same-Branch
                          </span>
                        )}
                        {typeof activeQuote.estimatedDistanceKm === 'number' && (
                          <span className="merchant-quote-pill">
                            {activeQuote.estimatedDistanceKm} km
                          </span>
                        )}
                      </div>
                    </div>

                    {(activeQuote.originBranch || activeQuote.destinationBranch) && (
                      <div className="merchant-quote-branches">
                        <span>{activeQuote.originBranch?.branchName || 'Origin Hub'}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span>{activeQuote.destinationBranch?.branchName || 'Destination Hub'}</span>
                      </div>
                    )}

                    {activeQuote.breakdown && (
                      <div className="merchant-quote-breakdown">
                        <div className="merchant-quote-breakdown__item">
                          <span className="merchant-quote-breakdown__key">Base Fee</span>
                          <span className="merchant-quote-breakdown__val">
                            {activeQuote.currency || 'LKR'}{' '}
                            {Number(activeQuote.breakdown.baseFee ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="merchant-quote-breakdown__item">
                          <span className="merchant-quote-breakdown__key">Distance Fee</span>
                          <span className="merchant-quote-breakdown__val">
                            {activeQuote.currency || 'LKR'}{' '}
                            {Number(activeQuote.breakdown.distanceFee ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="merchant-quote-breakdown__item">
                          <span className="merchant-quote-breakdown__key">Weight Fee</span>
                          <span className="merchant-quote-breakdown__val">
                            {activeQuote.currency || 'LKR'}{' '}
                            {Number(activeQuote.breakdown.weightFee ?? 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="merchant-quote-breakdown__item">
                          <span className="merchant-quote-breakdown__key">Size Surcharge</span>
                          <span className="merchant-quote-breakdown__val">
                            {activeQuote.currency || 'LKR'}{' '}
                            {Number(activeQuote.breakdown.sizeSurcharge ?? 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    )}

                    {activeQuote.quoteReference && (
                      <span className="merchant-quote-ref">
                        Quote Ref: {activeQuote.quoteReference}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="merchant-form-hint" style={{ marginTop: 0 }}>
                    Enter pickup &amp; delivery addresses with 5-digit postal codes to preview the
                    exact fee and assigned SwiftDrop hubs.
                  </p>
                )}
              </div>

              {/* Sticky Primary Submit & Cancel */}
              <div className="merchant-summary-actions">
                <button
                  type="submit"
                  form={FORM_ID}
                  disabled={createMutation.isPending}
                  className="merchant-submit-btn"
                >
                  {createMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Creating Order…</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="h-4 w-4" />
                      <span>Create Delivery Order</span>
                    </>
                  )}
                </button>
                <Link href="/merchant/orders" className="merchant-cancel-btn">
                  Cancel
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

type IconTone = 'blue' | 'indigo' | 'emerald' | 'amber' | 'cyan';

function SectionCard({
  step,
  title,
  subtitle,
  icon: Icon,
  tone = 'blue',
  children,
}: {
  step: string;
  title: string;
  subtitle?: string;
  icon: React.ElementType;
  tone?: IconTone;
  children: React.ReactNode;
}) {
  return (
    <section className="merchant-form-card">
      <div className="merchant-form-card__header">
        <div className="merchant-form-card__header-left">
          <div className={`merchant-form-card__icon merchant-form-card__icon--${tone}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="merchant-form-card__title">{title}</h2>
            {subtitle && <p className="merchant-form-card__subtitle">{subtitle}</p>}
          </div>
        </div>
        <span className="merchant-form-card__step">{step}</span>
      </div>
      {children}
    </section>
  );
}

function FormField({
  id,
  label,
  required = false,
  optional = false,
  fullWidth = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  fullWidth?: boolean;
  hint?: string;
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
        {optional && <span className="merchant-form-label__opt">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="merchant-form-error" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="merchant-form-hint">{hint}</p>
      ) : null}
    </div>
  );
}

function fieldInputCls(hasError: boolean): string {
  return hasError ? 'merchant-form-input merchant-form-input--error' : 'merchant-form-input';
}
