'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Building2,
  Home,
  Mail,
  Archive,
  Minus,
  Plus,
  X,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Truck,
  CreditCard,
  Banknote,
  MapPin,
  Package,
  LogIn,
} from 'lucide-react';
import { getOrderQuote, createOrder, OrderApiError } from '@/api/services/orders.api';
import { checkPostalCodeCoverage } from '@/api/services/organization.api';
import { getCurrentUserProfile } from '@/api/services/auth.api';
import { useBookingStore } from '@/store/booking.store';
import { useAuthStore } from '@/store/auth.store';
import PostalAreaCombobox from '@/components/booking/PostalAreaCombobox';
import type { ParcelSize, PickupMethod, PaymentMethod } from '@/types/order.types';
import type { PostalAreaDto } from '@/types/organization.types';

const POSTAL_CODE_REGEX = /^\d{5}$/;

function getCoverageErrorDetails(
  locationType: string | undefined,
  pickupPostalCode: string,
  dropoffPostalCode: string
): { title: string; guidance: string } {
  const normalized = locationType?.toUpperCase();
  if (normalized === 'PICKUP') {
    return {
      title: 'Pickup Postal Area Outside Branch Coverage',
      guidance: `Pickup postal code ${pickupPostalCode} is not currently assigned to an active SwiftDrop branch. Please select another pickup Postal Area to continue.`,
    };
  }
  if (normalized === 'DESTINATION') {
    return {
      title: 'Destination Postal Area Outside Branch Coverage',
      guidance: `Destination postal code ${dropoffPostalCode} is not currently assigned to an active SwiftDrop branch. Please select another destination Postal Area to continue.`,
    };
  }
  return {
    title: 'Route Outside Active Branch Coverage',
    guidance:
      'Either the pickup or destination Postal Area is not currently assigned to an active SwiftDrop branch. Please verify both Postal Areas.',
  };
}

/** Sri Lankan mobile number: +94 followed by 9 digits (spaces and dashes allowed). */
const SL_MOBILE_REGEX = /^\+94\d{9}$/;
const SL_MOBILE_MESSAGE = 'Enter a mobile number starting with +94, e.g. +94 77 123 4567';
function isSriLankanMobile(value: string): boolean {
  return SL_MOBILE_REGEX.test(value.replace(/[\s-]/g, ''));
}

const bookingSchema = z
  .object({
    pickupAddress: z
      .string()
      .trim()
      .min(5, 'Please enter a valid pickup address (at least 5 characters)'),
    pickupPostalCode: z
      .string()
      .trim()
      .regex(POSTAL_CODE_REGEX, 'Please select a valid 5-digit pickup postal code'),
    pickupContactName: z
      .string()
      .trim()
      .min(2, 'Please enter the sender contact name'),
    pickupContactPhone: z
      .string()
      .trim()
      .min(1, 'Please enter the sender mobile number')
      .refine(isSriLankanMobile, SL_MOBILE_MESSAGE),
    dropoffAddress: z
      .string()
      .trim()
      .min(5, 'Please enter a valid destination address (at least 5 characters)'),
    dropoffPostalCode: z
      .string()
      .trim()
      .regex(POSTAL_CODE_REGEX, 'Please select a valid 5-digit destination postal code'),
    dropoffContactName: z
      .string()
      .trim()
      .min(2, 'Please enter the recipient name'),
    dropoffContactPhone: z
      .string()
      .trim()
      .min(1, 'Please enter the recipient mobile number')
      .refine(isSriLankanMobile, SL_MOBILE_MESSAGE),
    parcelDescription: z
      .string()
      .trim()
      .min(2, 'Please describe the parcel contents'),
    parcelSize: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'EXTRA_LARGE']),
    weightKg: z
      .number({ message: 'Please enter a valid parcel weight in kg' })
      .min(0.1, 'Parcel weight must be at least 0.1 kg')
      .max(500, 'Parcel weight cannot exceed 500 kg'),
    pickupMethod: z.enum(['COURIER_PICKUP', 'BRANCH_DROPOFF']),
    paymentMethod: z.enum(['PREPAID', 'COD']),
    codAmount: z
      .number({ message: 'Please enter a valid COD amount' })
      .min(0, 'COD amount cannot be negative'),
    paymentConfirmationToken: z.string().optional(),
    deliveryInstructions: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.paymentMethod === 'COD' && (!values.codAmount || values.codAmount <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['codAmount'],
        message: 'Please enter the Cash on Delivery (COD) collection amount (> 0 LKR)',
      });
    }
  });

type BookingFormValues = z.infer<typeof bookingSchema>;

const PARCEL_SIZE_OPTIONS: {
  value: ParcelSize;
  label: string;
  hint: string;
  limitLabel: string;
  Icon: typeof Package;
  /** Heaviest weight (kg) that still counts as this size. */
  maxWeight: number;
}[] = [
  { value: 'SMALL', label: 'Small', hint: 'Documents & envelopes', limitLabel: '≤ 2 kg', Icon: Mail, maxWeight: 2 },
  { value: 'MEDIUM', label: 'Medium', hint: 'Standard shoebox parcel', limitLabel: '≤ 10 kg', Icon: Archive, maxWeight: 10 },
  { value: 'LARGE', label: 'Large', hint: 'Carton box / electronics', limitLabel: '≤ 25 kg', Icon: Package, maxWeight: 25 },
  { value: 'EXTRA_LARGE', label: 'Extra Large', hint: 'Bulky freight item', limitLabel: '> 25 kg', Icon: Truck, maxWeight: Infinity },
];

/** The size form factor is set from the weight: the first size whose limit covers it. */
function sizeForWeight(weightKg: number): ParcelSize {
  return (PARCEL_SIZE_OPTIONS.find((opt) => weightKg <= opt.maxWeight) ?? PARCEL_SIZE_OPTIONS[3]).value;
}

const MIN_WEIGHT_KG = 0.1;
const MAX_WEIGHT_KG = 500;
const ADDRESS_MAX = 500;
const INSTRUCTIONS_MAX = 250;

export default function RequestDeliveryPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { step, setStep, resetBookingUi } = useBookingStore();
  const { user, activeRole } = useAuthStore();

  const [selectedPickupArea, setSelectedPickupArea] = useState<PostalAreaDto | null>(null);
  const [selectedDropoffArea, setSelectedDropoffArea] = useState<PostalAreaDto | null>(null);

  const [debouncedQuoteInputs, setDebouncedQuoteInputs] = useState<{
    pickupAddress: string;
    pickupPostalCode: string;
    dropoffAddress: string;
    dropoffPostalCode: string;
    parcelSize: ParcelSize;
    weightKg: number;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      pickupAddress: '',
      pickupPostalCode: '',
      pickupContactName: '',
      pickupContactPhone: '',
      dropoffAddress: '',
      dropoffPostalCode: '',
      dropoffContactName: '',
      dropoffContactPhone: '',
      parcelDescription: '',
      parcelSize: 'MEDIUM',
      weightKg: 2.0,
      pickupMethod: 'COURIER_PICKUP',
      paymentMethod: 'PREPAID',
      codAmount: 0,
      paymentConfirmationToken: '',
      deliveryInstructions: '',
    },
    mode: 'onTouched',
  });

  const watchedValues = watch();
  // "Continue to review" is enabled only when every compulsory field is filled in and valid.
  const isFormComplete = bookingSchema.safeParse(watchedValues).success;

  // Reset step to 1 on initial mount
  useEffect(() => {
    resetBookingUi();
  }, [resetBookingUi]);

  // Fetch authenticated user profile via TanStack Query to prefill sender details
  const { data: profile } = useQuery({
    queryKey: ['current-user-profile'],
    queryFn: getCurrentUserProfile,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (profile) {
      if (profile.name && !watchedValues.pickupContactName) {
        setValue('pickupContactName', profile.name, { shouldValidate: true });
      }
      if (profile.phone && !watchedValues.pickupContactPhone) {
        setValue('pickupContactPhone', profile.phone, { shouldValidate: true });
      }
      if (profile.address && !watchedValues.pickupAddress) {
        setValue('pickupAddress', profile.address, { shouldValidate: true });
      }
    }
  }, [profile, setValue, watchedValues.pickupContactName, watchedValues.pickupContactPhone, watchedValues.pickupAddress]);

  // Debounce quote inputs for live quotation calculation from POST /api/v1/orders/quote
  useEffect(() => {
    const pickup = watchedValues.pickupAddress?.trim() || '';
    const pickupPostal = watchedValues.pickupPostalCode?.trim() || '';
    const dropoff = watchedValues.dropoffAddress?.trim() || '';
    const dropoffPostal = watchedValues.dropoffPostalCode?.trim() || '';
    const weight = Number(watchedValues.weightKg);
    const size = watchedValues.parcelSize;

    if (
      pickup.length < 5 ||
      dropoff.length < 5 ||
      !POSTAL_CODE_REGEX.test(pickupPostal) ||
      !POSTAL_CODE_REGEX.test(dropoffPostal) ||
      !weight ||
      weight <= 0 ||
      isNaN(weight)
    ) {
      setDebouncedQuoteInputs(null);
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedQuoteInputs({
        pickupAddress: pickup,
        pickupPostalCode: pickupPostal,
        dropoffAddress: dropoff,
        dropoffPostalCode: dropoffPostal,
        parcelSize: size,
        weightKg: weight,
      });
    }, 450);

    return () => clearTimeout(timer);
  }, [
    watchedValues.pickupAddress,
    watchedValues.pickupPostalCode,
    watchedValues.dropoffAddress,
    watchedValues.dropoffPostalCode,
    watchedValues.parcelSize,
    watchedValues.weightKg,
  ]);

  // Authoritative Delivery Quotation query (POST /api/v1/orders/quote)
  const {
    data: quote,
    isFetching: isLoadingQuote,
    error: quoteErrorRaw,
    refetch: refetchQuote,
  } = useQuery({
    queryKey: ['order-quote', debouncedQuoteInputs],
    queryFn: () => {
      if (!debouncedQuoteInputs) {
        throw new Error('Enter pickup and destination addresses to calculate a quote.');
      }
      return getOrderQuote(debouncedQuoteInputs);
    },
    enabled: Boolean(debouncedQuoteInputs),
    retry: false,
    staleTime: 30_000,
  });

  const quoteError = quoteErrorRaw as OrderApiError | null;

  const isMerchantBooking = activeRole === 'MERCHANT';

  // Order creation mutation (POST /api/v1/orders)
  const createOrderMutation = useMutation({
    mutationFn: (values: BookingFormValues) =>
      createOrder({
        orderSourceType: isMerchantBooking ? 'MERCHANT' : 'CUSTOMER',
        merchantOrganizationId:
          isMerchantBooking && user?.organizationId ? String(user.organizationId) : undefined,
        pickupMethod: values.pickupMethod as PickupMethod,
        paymentMethod: values.paymentMethod as PaymentMethod,
        codAmount: values.paymentMethod === 'COD' ? Number(values.codAmount) : 0,
        quoteReference: quote?.quoteReference,
        paymentConfirmationToken:
          values.paymentMethod === 'PREPAID' && values.paymentConfirmationToken?.trim()
            ? values.paymentConfirmationToken.trim()
            : undefined,
        pickupAddress: values.pickupAddress.trim(),
        pickupPostalCode: values.pickupPostalCode.trim(),
        pickupCity: selectedPickupArea?.areaName,
        pickupContactName: values.pickupContactName.trim(),
        pickupContactPhone: values.pickupContactPhone.trim(),
        dropoffAddress: values.dropoffAddress.trim(),
        dropoffPostalCode: values.dropoffPostalCode.trim(),
        dropoffCity: selectedDropoffArea?.areaName,
        dropoffContactName: values.dropoffContactName.trim(),
        dropoffContactPhone: values.dropoffContactPhone.trim(),
        parcelDescription: values.parcelDescription.trim(),
        parcelSize: values.parcelSize as ParcelSize,
        weightKg: Number(values.weightKg),
        deliveryInstructions: values.deliveryInstructions?.trim() || undefined,
      }),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
      const params = new URLSearchParams({
        trackingNumber: order.trackingNumber,
        id: String(order.id),
        fee: String(order.deliveryFee),
        currency: order.currency || 'LKR',
        status: order.statusLabel || order.status,
        pickup: order.pickupAddress,
        dropoff: order.dropoffAddress,
        originBranch: order.originBranchName || '',
        destinationBranch: order.destinationBranchName || '',
        paymentMethod: String(order.paymentMethod || watchedValues.paymentMethod),
        paymentStatus: String(order.paymentStatus || ''),
        pickupMethod: String(order.pickupMethod || watchedValues.pickupMethod),
      });
      router.push(`/book/confirmation?${params.toString()}`);
    },
  });

  const submitError = createOrderMutation.error as OrderApiError | null;

  // Clear stale submission errors when postal codes change
  useEffect(() => {
    createOrderMutation.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedValues.pickupPostalCode, watchedValues.dropoffPostalCode]);

  const handleContinueToReview = async () => {
    createOrderMutation.reset();
    const valid = await trigger();
    if (!valid) return;

    if (!quote && !isLoadingQuote) {
      const res = await refetchQuote();
      if (res.error) return;
    }
    if (quoteError) return;

    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Branch Coverage is checked for each postal code on its own as soon as it is selected, so both
  // branch cards can show "outside coverage" at once (the quote stops at the first uncovered side).
  const pickupPostalToCheck = POSTAL_CODE_REGEX.test(watchedValues.pickupPostalCode?.trim() || '')
    ? watchedValues.pickupPostalCode.trim()
    : '';
  const dropoffPostalToCheck = POSTAL_CODE_REGEX.test(watchedValues.dropoffPostalCode?.trim() || '')
    ? watchedValues.dropoffPostalCode.trim()
    : '';
  const { data: pickupCoverage, isFetching: isCheckingPickupCoverage } = useQuery({
    queryKey: ['postal-coverage', pickupPostalToCheck],
    queryFn: () => checkPostalCodeCoverage(pickupPostalToCheck),
    enabled: Boolean(pickupPostalToCheck),
    retry: false,
    staleTime: 30_000,
  });
  const { data: dropoffCoverage, isFetching: isCheckingDropoffCoverage } = useQuery({
    queryKey: ['postal-coverage', dropoffPostalToCheck],
    queryFn: () => checkPostalCodeCoverage(dropoffPostalToCheck),
    enabled: Boolean(dropoffPostalToCheck),
    retry: false,
    staleTime: 30_000,
  });

  const pickupCoverageUnsupported =
    pickupCoverage?.covered === false ||
    (quoteError?.status === 422 && quoteError.locationType?.toUpperCase() === 'PICKUP');
  const destinationCoverageUnsupported =
    dropoffCoverage?.covered === false ||
    (quoteError?.status === 422 && quoteError.locationType?.toUpperCase() === 'DESTINATION');
  const originBranch =
    quote?.originBranch ?? (pickupCoverage?.covered ? pickupCoverage.branch : undefined);
  const destinationBranch =
    quote?.destinationBranch ?? (dropoffCoverage?.covered ? dropoffCoverage.branch : undefined);
  const isResolvingOrigin = isLoadingQuote || isCheckingPickupCoverage;
  const isResolvingDestination = isLoadingQuote || isCheckingDropoffCoverage;
  const submitCoverageDetails =
    submitError?.status === 422
      ? getCoverageErrorDetails(
          submitError.locationType,
          watchedValues.pickupPostalCode,
          watchedValues.dropoffPostalCode
        )
      : null;

  // Size form factor follows the entered weight; the customer cannot pick it.
  const enteredWeight = Number(watchedValues.weightKg);
  useEffect(() => {
    if (!Number.isFinite(enteredWeight) || enteredWeight <= 0) return;
    const size = sizeForWeight(enteredWeight);
    if (getValues('parcelSize') !== size) {
      setValue('parcelSize', size, { shouldValidate: true });
    }
  }, [enteredWeight, getValues, setValue]);

  /** Weight stepper (- / +), kept within the allowed range. */
  const stepWeight = (delta: number) => {
    const current = Number(watchedValues.weightKg) || 0;
    const next = Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, Math.round((current + delta) * 10) / 10));
    setValue('weightKg', next, { shouldValidate: true });
  };

  const onConfirmSubmit = (values: BookingFormValues) => {
    createOrderMutation.mutate(values);
  };

  return (
    <div className="sd-fullpage-root">
      {/* ---------------- TOP HEADER BAR ---------------- */}
      {/* ---------------- MAIN CANVAS ---------------- */}
      <main className="sd-fullpage-body">
        <div className="sd-content-wrapper">
          <form onSubmit={handleSubmit(onConfirmSubmit)} noValidate>
            {/* ---------------- STEP 1: REQUEST A DELIVERY ---------------- */}
            {step === 1 && (
              <div className="sd-details-column">
                <div className="sd-intro-block">
                  <h2 className="sd-section-heading">Where are we delivering?</h2>
                  <p className="sd-section-subheading">
                    Enter sender, recipient, parcel, pickup, and payment details.
                  </p>
                </div>

                {/* Pickup Details (left) and Delivery Destination (right) side by side */}
                <div className="sd-pair-grid">
                  {/* ---------------- Pickup Details ---------------- */}
                  <div className="sd-card-panel">
                    <div className="sd-section-head">
                      <div className="sd-section-icon">
                        <MapPin size={18} />
                      </div>
                      <div>
                        <div className="sd-section-title">Pickup Details</div>
                        <div className="sd-section-sub">Where should our courier collect the parcel?</div>
                      </div>
                    </div>

                    <div className="sd-field-group">
                      <div className="sd-label-row">
                        <label htmlFor="pickupAddress" className="sd-field-label">
                          Street Address &amp; Landmark <span className="sd-required">*</span>
                        </label>
                        <span className="sd-counter">
                          {(watchedValues.pickupAddress || '').length}/{ADDRESS_MAX}
                        </span>
                      </div>
                      <div className="sd-input-wrap">
                        <MapPin size={16} className="sd-input-icon" />
                        <input
                          id="pickupAddress"
                          type="text"
                          maxLength={ADDRESS_MAX}
                          placeholder="e.g. 120 Galle Road, Colombo 03"
                          {...register('pickupAddress')}
                          className={`sd-text-input with-icon ${errors.pickupAddress ? 'has-error' : ''}`}
                        />
                        {watchedValues.pickupAddress && (
                          <button
                            type="button"
                            className="sd-clear-btn"
                            aria-label="Clear pickup address"
                            onClick={() => setValue('pickupAddress', '', { shouldValidate: true })}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      {errors.pickupAddress && (
                        <div className="sd-error-hint">{errors.pickupAddress.message}</div>
                      )}
                    </div>

                    <PostalAreaCombobox
                      id="pickupPostalCode"
                      label="Pickup Postal Area / postal code *"
                      value={watchedValues.pickupPostalCode}
                      selectedArea={selectedPickupArea}
                      onSelect={(area) => {
                        setSelectedPickupArea(area);
                        setValue('pickupPostalCode', area ? area.postalCode : '', {
                          shouldValidate: true,
                        });
                      }}
                      error={errors.pickupPostalCode?.message}
                    />

                    <div className="sd-two-col">
                      <div className="sd-field-group">
                        <label htmlFor="pickupContactName" className="sd-field-label">
                          Sender Full Name <span className="sd-required">*</span>
                        </label>
                        <input
                          id="pickupContactName"
                          type="text"
                          placeholder="Sender full name"
                          {...register('pickupContactName')}
                          className={`sd-text-input ${errors.pickupContactName ? 'has-error' : ''}`}
                        />
                        {errors.pickupContactName && (
                          <div className="sd-error-hint">{errors.pickupContactName.message}</div>
                        )}
                      </div>

                      <div className="sd-field-group">
                        <label htmlFor="pickupContactPhone" className="sd-field-label">
                          Sender Mobile Contact <span className="sd-required">*</span>
                        </label>
                        <input
                          id="pickupContactPhone"
                          type="text"
                          placeholder="+94 77 123 4567"
                          {...register('pickupContactPhone')}
                          className={`sd-text-input ${errors.pickupContactPhone ? 'has-error' : ''}`}
                        />
                        {errors.pickupContactPhone && (
                          <div className="sd-error-hint">{errors.pickupContactPhone.message}</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ---------------- Delivery Destination ---------------- */}
                  <div className="sd-card-panel">
                    <div className="sd-section-head">
                      <div className="sd-section-icon">
                        <MapPin size={18} />
                      </div>
                      <div>
                        <div className="sd-section-title">Delivery Destination</div>
                        <div className="sd-section-sub">Provide precise recipient dispatch destination</div>
                      </div>
                    </div>

                    <div className="sd-field-group">
                      <div className="sd-label-row">
                        <label htmlFor="dropoffAddress" className="sd-field-label">
                          Drop-off Street Address <span className="sd-required">*</span>
                        </label>
                        <span className="sd-counter">
                          {(watchedValues.dropoffAddress || '').length}/{ADDRESS_MAX}
                        </span>
                      </div>
                      <div className="sd-input-wrap">
                        <MapPin size={16} className="sd-input-icon" />
                        <input
                          id="dropoffAddress"
                          type="text"
                          maxLength={ADDRESS_MAX}
                          placeholder="e.g. 45 Peradeniya Road, Kandy"
                          {...register('dropoffAddress')}
                          className={`sd-text-input with-icon ${errors.dropoffAddress ? 'has-error' : ''}`}
                        />
                        {watchedValues.dropoffAddress && (
                          <button
                            type="button"
                            className="sd-clear-btn"
                            aria-label="Clear destination address"
                            onClick={() => setValue('dropoffAddress', '', { shouldValidate: true })}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      {errors.dropoffAddress && (
                        <div className="sd-error-hint">{errors.dropoffAddress.message}</div>
                      )}
                    </div>

                    <PostalAreaCombobox
                      id="dropoffPostalCode"
                      label="Destination Postal Area / postal code *"
                      value={watchedValues.dropoffPostalCode}
                      selectedArea={selectedDropoffArea}
                      onSelect={(area) => {
                        setSelectedDropoffArea(area);
                        setValue('dropoffPostalCode', area ? area.postalCode : '', {
                          shouldValidate: true,
                        });
                      }}
                      error={errors.dropoffPostalCode?.message}
                    />

                    <div className="sd-two-col">
                      <div className="sd-field-group">
                        <label htmlFor="dropoffContactName" className="sd-field-label">
                          Recipient Full Name <span className="sd-required">*</span>
                        </label>
                        <input
                          id="dropoffContactName"
                          type="text"
                          placeholder="Who will receive the parcel?"
                          {...register('dropoffContactName')}
                          className={`sd-text-input ${errors.dropoffContactName ? 'has-error' : ''}`}
                        />
                        {errors.dropoffContactName && (
                          <div className="sd-error-hint">{errors.dropoffContactName.message}</div>
                        )}
                      </div>

                      <div className="sd-field-group">
                        <label htmlFor="dropoffContactPhone" className="sd-field-label">
                          Recipient Mobile <span className="sd-required">*</span>
                        </label>
                        <input
                          id="dropoffContactPhone"
                          type="text"
                          placeholder="+94 71 987 6543"
                          {...register('dropoffContactPhone')}
                          className={`sd-text-input ${errors.dropoffContactPhone ? 'has-error' : ''}`}
                        />
                        {errors.dropoffContactPhone && (
                          <div className="sd-error-hint">{errors.dropoffContactPhone.message}</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ---------------- Cargo Specifications ---------------- */}
                <div className="sd-card-panel">
                  <div className="sd-section-head">
                    <div className="sd-section-icon">
                      <Package size={18} />
                    </div>
                    <div>
                      <div className="sd-section-title">Cargo Specifications</div>
                      <div className="sd-section-sub">
                        Accurate physical dimensions ensure calibrated rate calculation
                      </div>
                    </div>
                  </div>

                  <div className="sd-field-group">
                    <label htmlFor="parcelDescription" className="sd-field-label">
                      Cargo Item Manifest Description <span className="sd-required">*</span>
                    </label>
                    <input
                      id="parcelDescription"
                      type="text"
                      placeholder="e.g. Legal contracts, Laptop charger, Apparel box"
                      {...register('parcelDescription')}
                      className={`sd-text-input ${errors.parcelDescription ? 'has-error' : ''}`}
                    />
                    {errors.parcelDescription && (
                      <div className="sd-error-hint">{errors.parcelDescription.message}</div>
                    )}
                  </div>

                  <div className="sd-field-group">
                    <div className="sd-label-row">
                      <span className="sd-field-label" id="parcelSizeLabel">
                        Size Form Factor <span className="sd-required">*</span>
                      </span>
                      <span className="sd-counter">Set automatically from the weight</span>
                    </div>
                    <div className="sd-size-grid" role="group" aria-labelledby="parcelSizeLabel">
                      {PARCEL_SIZE_OPTIONS.map((opt) => {
                        const isSelected = watchedValues.parcelSize === opt.value;
                        const SizeIcon = opt.Icon;
                        return (
                          <div
                            key={opt.value}
                            aria-current={isSelected ? 'true' : undefined}
                            className={`sd-size-card sd-size-card--auto ${isSelected ? 'selected' : ''}`}
                          >
                            <span className="sd-size-top">
                              <SizeIcon size={18} className="sd-size-icon" />
                              <span className={`sd-size-radio ${isSelected ? 'selected' : ''}`}>
                                {isSelected && <Check size={11} strokeWidth={3.5} color="#ffffff" />}
                              </span>
                            </span>
                            <span className="sd-size-name">{opt.label}</span>
                            <span className="sd-size-hint">{opt.hint}</span>
                            <span className="sd-size-limit">{opt.limitLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sd-field-group">
                    <label htmlFor="weightKg" className="sd-field-label">
                      Verified Gross Weight <span className="sd-required">*</span>
                    </label>
                    <div className="sd-weight-row">
                      <button
                        type="button"
                        className="sd-step-btn"
                        aria-label="Decrease weight"
                        onClick={() => stepWeight(-0.1)}
                      >
                        <Minus size={16} />
                      </button>
                      <div className={`sd-weight-box ${errors.weightKg ? 'has-error' : ''}`}>
                        <input
                          id="weightKg"
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min={MIN_WEIGHT_KG}
                          max={MAX_WEIGHT_KG}
                          {...register('weightKg', { valueAsNumber: true })}
                          className="sd-weight-input"
                        />
                        <span className="sd-weight-unit">kg</span>
                      </div>
                      <button
                        type="button"
                        className="sd-step-btn"
                        aria-label="Increase weight"
                        onClick={() => stepWeight(0.1)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    {errors.weightKg ? (
                      <div className="sd-error-hint">{errors.weightKg.message}</div>
                    ) : (
                      <div className="sd-hint">Max cargo limit per unit: {MAX_WEIGHT_KG} kg</div>
                    )}
                  </div>

                  <div className="sd-field-group">
                    <div className="sd-label-row">
                      <label htmlFor="deliveryInstructions" className="sd-field-label">
                        Special Delivery Instructions <span className="sd-optional">(Optional)</span>
                      </label>
                      <span className="sd-counter">
                        {(watchedValues.deliveryInstructions || '').length}/{INSTRUCTIONS_MAX}
                      </span>
                    </div>
                    <textarea
                      id="deliveryInstructions"
                      rows={3}
                      maxLength={INSTRUCTIONS_MAX}
                      placeholder="Gate code, call on arrival, fragile..."
                      {...register('deliveryInstructions')}
                      className="sd-text-input sd-textarea"
                    />
                  </div>
                </div>

                {/* ---------------- Pickup Method & Payment ---------------- */}
                <div className="sd-card-panel">
                  <div className="sd-section-head">
                    <div className="sd-section-icon">
                      <Truck size={18} />
                    </div>
                    <div>
                      <div className="sd-section-title">Pickup Method &amp; Payment</div>
                      <div className="sd-section-sub">
                        How the parcel reaches us and how the delivery is paid
                      </div>
                    </div>
                  </div>

                  <div className="sd-field-group">
                    <label className="sd-field-label">
                      Pickup Method <span className="sd-required">*</span>
                    </label>
                    <div className="sd-option-grid">
                      {(
                        [
                          {
                            value: 'COURIER_PICKUP',
                            label: 'Courier Pickup',
                            hint: 'Courier collects from your pickup address',
                            Icon: Truck,
                          },
                          {
                            value: 'BRANCH_DROPOFF',
                            label: 'Branch Drop-Off',
                            hint: 'Drop off parcel directly at origin branch',
                            Icon: Building2,
                          },
                        ] as const
                      ).map((opt) => {
                        const isSelected = watchedValues.pickupMethod === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setValue('pickupMethod', opt.value, { shouldValidate: true })}
                            className={`sd-size-card ${isSelected ? 'selected' : ''}`}
                          >
                            <span className="sd-size-top">
                              <opt.Icon size={18} className="sd-size-icon" />
                              <span className={`sd-size-radio ${isSelected ? 'selected' : ''}`}>
                                {isSelected && <Check size={11} strokeWidth={3.5} color="#ffffff" />}
                              </span>
                            </span>
                            <span className="sd-size-name">{opt.label}</span>
                            <span className="sd-size-hint">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sd-field-group">
                    <label className="sd-field-label">
                      Payment Method <span className="sd-required">*</span>
                    </label>
                    <div className="sd-option-grid">
                      {(
                        [
                          {
                            value: 'PREPAID',
                            label: 'Prepaid',
                            hint: 'Pay at branch drop-off or to the courier at pickup',
                            Icon: CreditCard,
                          },
                          {
                            value: 'COD',
                            label: 'Cash on Delivery (COD)',
                            hint: 'Courier collects payment upon delivery',
                            Icon: Banknote,
                          },
                        ] as const
                      ).map((opt) => {
                        const isSelected = watchedValues.paymentMethod === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setValue('paymentMethod', opt.value, { shouldValidate: true });
                              if (opt.value === 'PREPAID') {
                                setValue('codAmount', 0, { shouldValidate: true });
                              }
                            }}
                            className={`sd-size-card ${isSelected ? 'selected' : ''}`}
                          >
                            <span className="sd-size-top">
                              <opt.Icon size={18} className="sd-size-icon" />
                              <span className={`sd-size-radio ${isSelected ? 'selected' : ''}`}>
                                {isSelected && <Check size={11} strokeWidth={3.5} color="#ffffff" />}
                              </span>
                            </span>
                            <span className="sd-size-name">{opt.label}</span>
                            <span className="sd-size-hint">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {watchedValues.paymentMethod === 'COD' && (
                    <div className="sd-field-group">
                      <label htmlFor="codAmount" className="sd-field-label">
                        COD Collection Amount from Recipient (LKR) <span className="sd-required">*</span>
                      </label>
                      <input
                        id="codAmount"
                        type="number"
                        step="50"
                        min="1"
                        placeholder="e.g. 4500.00"
                        {...register('codAmount', { valueAsNumber: true })}
                        className={`sd-text-input ${errors.codAmount ? 'has-error' : ''}`}
                      />
                      {errors.codAmount && (
                        <div className="sd-error-hint">{errors.codAmount.message}</div>
                      )}
                    </div>
                  )}
                </div>

                {/* ---------------- Branch Selection & Fee ---------------- */}
                <div className="sd-card-panel">
                  <div className="sd-field-group">
                    <div className="sd-branch-header-title">
                      Branches handling this delivery
                    </div>
                    <div className="sd-branch-sub">
                      The branches covering your pickup and destination postal areas are selected for you.
                    </div>

                    {/* Quotation Error Alert: only for non-coverage errors. Coverage problems
                        (422) are shown in red on the branch cards themselves. */}
                    {quoteError && quoteError.status !== 422 && (
                      <div role="alert" className="sd-screenshot-error" style={{ marginBottom: '0.25rem' }}>
                        <AlertCircle size={18} color="#e11d48" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ fontWeight: 700 }}>Quotation Error</div>
                          <div>{quoteError.message}</div>
                        </div>
                      </div>
                    )}

                    <div className="sd-branch-list">
                      <div
                        className={`sd-branch-card ${originBranch && !pickupCoverageUnsupported ? 'selected' : ''} ${
                          pickupCoverageUnsupported ? 'unsupported' : ''
                        }`}
                      >
                        <div className="sd-branch-left">
                          <div className={`sd-branch-icon ${originBranch && !pickupCoverageUnsupported ? 'selected' : ''}`}>
                            <Home size={18} />
                          </div>
                          <div>
                            <div className="sd-branch-kicker">Origin Pickup Branch</div>
                            <div className="sd-branch-name">
                              {pickupCoverageUnsupported
                                ? 'Outside active Branch Coverage'
                                : isResolvingOrigin
                                  ? 'Resolving origin branch by postal code...'
                                  : originBranch?.branchName ||
                                    (destinationCoverageUnsupported && pickupPostalToCheck
                                      ? 'Waiting for the destination branch'
                                      : 'Select pickup Postal Area to resolve')}
                            </div>
                            <div className="sd-branch-addr">
                              {pickupCoverageUnsupported
                                ? getCoverageErrorDetails('PICKUP', watchedValues.pickupPostalCode, watchedValues.dropoffPostalCode).guidance
                                : originBranch
                                  ? `Code: ${originBranch.branchCode} · Postal Code ${watchedValues.pickupPostalCode}`
                                  : destinationCoverageUnsupported && pickupPostalToCheck
                                    ? `Postal code ${watchedValues.pickupPostalCode} · confirmed once the destination postal area is covered`
                                    : 'Validated against active Branch Coverage'}
                            </div>
                          </div>
                        </div>
                        {originBranch?.eligible && !pickupCoverageUnsupported && (
                          <div className="sd-branch-check">
                            <Check size={16} color="#16a34a" strokeWidth={3} />
                          </div>
                        )}
                      </div>

                      <div
                        className={`sd-branch-card ${destinationBranch && !destinationCoverageUnsupported ? 'selected' : ''} ${
                          destinationCoverageUnsupported ? 'unsupported' : ''
                        }`}
                      >
                        <div className="sd-branch-left">
                          <div className={`sd-branch-icon ${destinationBranch && !destinationCoverageUnsupported ? 'selected' : ''}`}>
                            <Home size={18} />
                          </div>
                          <div>
                            <div className="sd-branch-kicker">Destination Delivery Branch</div>
                            <div className="sd-branch-name">
                              {destinationCoverageUnsupported
                                ? 'Outside active Branch Coverage'
                                : isResolvingDestination
                                  ? 'Resolving destination branch by postal code...'
                                  : destinationBranch?.branchName ||
                                    (pickupCoverageUnsupported && dropoffPostalToCheck
                                      ? 'Waiting for the pickup branch'
                                      : 'Select destination Postal Area to resolve')}
                            </div>
                            <div className="sd-branch-addr">
                              {destinationCoverageUnsupported
                                ? getCoverageErrorDetails('DESTINATION', watchedValues.pickupPostalCode, watchedValues.dropoffPostalCode).guidance
                                : destinationBranch
                                  ? `Code: ${destinationBranch.branchCode} · Postal Code ${watchedValues.dropoffPostalCode}`
                                  : pickupCoverageUnsupported && dropoffPostalToCheck
                                    ? `Postal code ${watchedValues.dropoffPostalCode} · checked once the pickup postal area is covered`
                                    : 'Validated against active Branch Coverage'}
                            </div>
                          </div>
                        </div>
                        {destinationBranch?.eligible && !destinationCoverageUnsupported && (
                          <div className="sd-branch-check">
                            <Check size={16} color="#16a34a" strokeWidth={3} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quotation Breakdown Summary */}
                  <div className="sd-quote-breakdown-box">
                    <div className="sd-quote-meta-row">
                      <span>Estimated Distance:</span>
                      <strong>
                        {quote?.estimatedDistanceKm !== undefined
                          ? `${Number(quote.estimatedDistanceKm).toFixed(2)} km`
                          : '—'}
                      </strong>
                    </div>
                    <div className="sd-quote-meta-row">
                      <span>Parcel Size &amp; Weight:</span>
                      <strong>
                        {watchedValues.parcelSize} · {watchedValues.weightKg || 0} kg
                      </strong>
                    </div>
                    <div className="sd-quote-meta-row">
                      <span>Selected Pickup Method:</span>
                      <strong>
                        {watchedValues.pickupMethod === 'BRANCH_DROPOFF'
                          ? 'Branch Drop-Off'
                          : 'Courier Pickup'}
                      </strong>
                    </div>
                    <div className="sd-quote-meta-row">
                      <span>Selected Payment Method:</span>
                      <strong>
                        {watchedValues.paymentMethod === 'COD'
                          ? `Cash on Delivery (COD: LKR ${Number(watchedValues.codAmount || 0).toFixed(2)})`
                          : 'Prepaid'}
                      </strong>
                    </div>

                    {quote?.breakdown && (
                      <>
                        <div className="sd-review-divider" />
                        <div className="sd-quote-meta-row">
                          <span>Base Fee:</span>
                          <span>
                            {quote.currency} {Number(quote.breakdown.baseFee || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="sd-quote-meta-row">
                          <span>Distance Charge:</span>
                          <span>
                            {quote.currency} {Number(quote.breakdown.distanceFee || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="sd-quote-meta-row">
                          <span>Weight Charge:</span>
                          <span>
                            {quote.currency} {Number(quote.breakdown.weightFee || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="sd-quote-meta-row">
                          <span>Size Surcharge ({watchedValues.parcelSize}):</span>
                          <span>
                            {quote.currency} {Number(quote.breakdown.sizeSurcharge || 0).toFixed(2)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Estimated fee */}
                  <div className="sd-price-box">
                    <div className="sd-fee-row">
                      <span className="sd-fee-label">Estimated delivery fee</span>
                      <span className="sd-fee-amount">
                        {isLoadingQuote ? (
                          <span style={{ fontSize: '0.9rem', color: '#64748b' }}>
                            <Loader2 size={15} className="animate-spin" style={{ display: 'inline', marginRight: '4px' }} />
                            Calculating...
                          </span>
                        ) : quote ? (
                          `${quote.currency || 'LKR'} ${Number(quote.estimatedFee).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        ) : (
                          <span className="sd-fee-placeholder">Enter route details</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Continue to review */}
                <div className="sd-next-row">
                  <button
                    type="button"
                    onClick={handleContinueToReview}
                    disabled={isLoadingQuote || Boolean(quoteError) || !quote || !isFormComplete}
                    className="sd-submit-btn"
                  >
                    Continue to review
                  </button>
                </div>
              </div>
            )}

            {/* ---------------- STEP 2: REVIEW & CONFIRM ---------------- */}
            {step === 2 && (
              <div className="sd-step2-layout">
                <div className="sd-intro-block" style={{ marginBottom: '1.25rem' }}>
                  <h2 className="sd-section-heading">Review your delivery</h2>
                  <p className="sd-section-subheading">
                    Confirm your booking details and submit to the SwiftDrop Order Service (`POST /api/v1/orders`).
                  </p>
                </div>

                {/* Submission Error Alert (401, 422, 400, 503) */}
                {submitError && (
                  <div role="alert" className="sd-screenshot-error">
                    <AlertCircle size={18} color="#e11d48" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                        {submitError.status === 401
                          ? 'Authentication Required'
                          : submitCoverageDetails
                            ? submitCoverageDetails.title
                            : 'Order Creation Failed'}
                      </div>
                      <div>{submitError.message}</div>
                      {submitCoverageDetails && (
                        <div style={{ marginTop: '0.45rem', fontSize: '0.78rem' }}>
                          {submitCoverageDetails.guidance} Go back to Step 1 to select a covered Postal Area.
                        </div>
                      )}
                      {submitError.status === 401 && (
                        <div style={{ marginTop: '0.5rem' }}>
                          <Link
                            href="/login?callbackUrl=/book"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              background: '#be123c',
                              color: '#ffffff',
                              padding: '0.35rem 0.75rem',
                              borderRadius: '6px',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            <LogIn size={13} /> Sign in to complete booking
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 2-Column Review Grid */}
                <div className="sd-review-grid">
                  {/* Left Card: Summary Details */}
                  <div className="sd-review-summary-card">
                    <div className="sd-review-row">
                      <span className="sd-review-label">Sender &amp; Pickup:</span>
                      <span className="sd-review-value">
                        {watchedValues.pickupContactName} ({watchedValues.pickupContactPhone}) ·{' '}
                        {watchedValues.pickupAddress} ({watchedValues.pickupPostalCode})
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Recipient &amp; Destination:</span>
                      <span className="sd-review-value">
                        {watchedValues.dropoffContactName} ({watchedValues.dropoffContactPhone}) ·{' '}
                        {watchedValues.dropoffAddress} ({watchedValues.dropoffPostalCode})
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Origin Branch:</span>
                      <span className="sd-review-value">
                        {quote?.originBranch?.branchName || 'Resolved on submission'} (
                        {quote?.originBranch?.branchCode || '—'})
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Destination Branch:</span>
                      <span className="sd-review-value">
                        {quote?.destinationBranch?.branchName || 'Resolved on submission'} (
                        {quote?.destinationBranch?.branchCode || '—'})
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Route Distance:</span>
                      <span className="sd-review-value">
                        {quote?.estimatedDistanceKm !== undefined
                          ? `${Number(quote.estimatedDistanceKm).toFixed(2)} km`
                          : '—'}
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Parcel Details:</span>
                      <span className="sd-review-value">
                        {watchedValues.parcelDescription} · {watchedValues.parcelSize} (
                        {watchedValues.weightKg} kg)
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Pickup Method:</span>
                      <span className="sd-review-value">
                        {watchedValues.pickupMethod === 'BRANCH_DROPOFF'
                          ? 'Branch Drop-Off at Origin Branch'
                          : 'Courier Pickup from Sender'}
                      </span>
                    </div>
                    <div className="sd-review-row">
                      <span className="sd-review-label">Payment Method:</span>
                      <span className="sd-review-value">
                        {watchedValues.paymentMethod === 'COD'
                          ? `Cash on Delivery (COD Collection: LKR ${Number(
                              watchedValues.codAmount || 0
                            ).toFixed(2)})`
                          : 'Prepaid'}
                      </span>
                    </div>
                    <div className="sd-review-divider" />
                    <div className="sd-review-row total">
                      <span className="sd-review-total-label">Estimated Delivery Charge:</span>
                      <span className="sd-review-total-amount">
                        {quote?.currency || 'LKR'}{' '}
                        {Number(quote?.estimatedFee || 0).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  <div className="sd-review-actions-panel">
                    <div className="sd-verification-note">
                      <ShieldCheck size={16} color="#16a34a" style={{ flexShrink: 0 }} />
                      <span>
                        Authoritative quote &amp; branch route verified by SwiftDrop Order Service.
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={createOrderMutation.isPending || submitError?.status === 422}
                      className="sd-submit-btn"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      {createOrderMutation.isPending ? (
                        <>
                          <Loader2 size={16} className="animate-spin" /> Creating Order...
                        </>
                      ) : (
                        <>Confirm booking &amp; create order →</>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        createOrderMutation.reset();
                        setStep(1);
                      }}
                      disabled={createOrderMutation.isPending}
                      className="sd-secondary-btn"
                    >
                      ← Back to edit details
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>
      </main>

      <style jsx global>{`
        .sd-fullpage-root button,
        .sd-fullpage-root input,
        .sd-fullpage-root select,
        .sd-fullpage-root textarea {
          font-family: inherit;
        }
        .sd-fullpage-root {
          width: 100%;
          min-height: 100vh;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
          background: #f4f7fb;
          display: flex;
          flex-direction: column;
        }
        .sd-fullpage-header {
          background: #0f1f38;
          color: #ffffff;
          padding: 1.25rem 2.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          width: 100%;
        }
        .sd-header-inner {
          display: flex;
          align-items: center;
          gap: 1.25rem;
          max-width: 1200px;
          margin: 0 auto;
        }
        .sd-back-btn {
          background: transparent;
          border: none;
          color: #ffffff;
          padding: 0;
          cursor: pointer;
          display: flex;
          align-items: center;
        }
        .sd-header-title {
          font-size: 1.35rem;
          font-weight: 700;
          color: #ffffff;
          margin: 0;
        }
        .sd-header-sub {
          font-size: 0.78rem;
          color: #8fa3bf;
          margin-top: 3px;
        }
        .sd-fullpage-body {
          flex: 1;
          padding: 2rem 2.5rem 4rem 2.5rem;
          background: #f4f7fb;
          width: 100%;
        }
        .sd-content-wrapper {
          width: 100%;
          max-width: 1200px;
          margin: 0 auto;
        }
        .sd-section-heading {
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
          margin: 0;
        }
        .sd-section-subheading {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0;
        }
        /* ---- Step 1: Pickup / Delivery / Cargo / Branch cards ---- */
        .sd-details-column {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        .sd-card-panel {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          padding: 1.85rem;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .sd-pair-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
          align-items: flex-start;
        }
        .sd-section-head {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          min-width: 0;
        }
        .sd-section-icon {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: #e0ecfe;
          color: #2563eb;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .sd-section-title {
          font-size: 1rem;
          font-weight: 700;
          color: #1a263b;
        }
        .sd-section-sub {
          font-size: 0.8125rem;
          color: #64748b;
          margin-top: 2px;
        }
        .sd-field-group {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .sd-field-label {
          font-size: 0.8125rem;
          font-weight: 700;
          color: #334155;
        }
        .sd-label-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .sd-counter {
          font-size: 0.74rem;
          font-weight: 600;
          color: #94a3b8;
        }
        .sd-required {
          color: #dc2626;
          font-weight: 800;
        }
        .sd-optional {
          font-size: 0.74rem;
          font-weight: 500;
          color: #64748b;
        }
        .sd-hint {
          font-size: 0.74rem;
          color: #64748b;
          line-height: 1.4;
        }
        .sd-two-col {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
        }
        .sd-text-input {
          width: 100%;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0.8rem 1rem;
          font-size: 0.85rem;
          color: #1a263b;
          outline: none;
          transition: all 0.15s ease;
          font-family: inherit;
        }
        .sd-text-input::placeholder {
          color: #94a3b8;
        }
        .sd-text-input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }
        .sd-text-input:-webkit-autofill,
        .sd-text-input:-webkit-autofill:hover,
        .sd-text-input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset;
          -webkit-text-fill-color: #1a263b;
          transition: background-color 9999s ease-out;
        }
        .sd-text-input.has-error {
          border-color: #ef4444;
          background: #fef2f2;
        }
        .sd-error-hint {
          font-size: 0.76rem;
          color: #dc2626;
          font-weight: 600;
          line-height: 1.35;
        }
        .sd-input-wrap {
          position: relative;
        }
        .sd-input-icon {
          position: absolute;
          left: 0.9rem;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
          pointer-events: none;
        }
        .sd-text-input.with-icon {
          padding-left: 2.5rem;
          padding-right: 2.4rem;
        }
        .sd-clear-btn {
          position: absolute;
          right: 0.7rem;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          color: #64748b;
          cursor: pointer;
          display: flex;
          align-items: center;
          padding: 0.2rem;
          border-radius: 6px;
        }
        .sd-clear-btn:hover {
          background: #f1f5f9;
          color: #0f172a;
        }
        .sd-textarea {
          resize: vertical;
          min-height: 84px;
          line-height: 1.45;
        }
        .sd-size-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 0.75rem;
        }
        .sd-option-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.75rem;
        }
        .sd-size-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 0.15rem;
          border: 1px solid #e2e8f0;
          background: #ffffff;
          border-radius: 12px;
          padding: 0.85rem;
          cursor: pointer;
          text-align: left;
          font-family: inherit;
          transition: all 0.15s ease;
        }
        .sd-size-card:hover {
          border-color: #cbd5e1;
        }
        .sd-size-card.selected {
          background: #f5f9ff;
          border: 1.5px solid #93c5fd;
        }
        /* Size form factor cards are display-only (set from the weight) */
        .sd-size-card--auto {
          cursor: default;
        }
        .sd-size-card--auto:not(.selected) {
          opacity: 0.6;
        }
        .sd-size-card--auto:not(.selected):hover {
          border-color: #e2e8f0;
        }
        .sd-size-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          margin-bottom: 0.4rem;
        }
        .sd-size-icon {
          color: #64748b;
        }
        .sd-size-card.selected .sd-size-icon {
          color: #2563eb;
        }
        .sd-size-radio {
          width: 16px;
          height: 16px;
          border-radius: 999px;
          border: 1.5px solid #cbd5e1;
          background: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .sd-size-radio.selected {
          background: #2563eb;
          border-color: #2563eb;
        }
        .sd-size-name {
          font-size: 0.875rem;
          font-weight: 700;
          color: #1a263b;
        }
        .sd-size-hint {
          font-size: 0.74rem;
          color: #64748b;
        }
        .sd-size-limit {
          font-size: 0.72rem;
          font-weight: 700;
          color: #1d4ed8;
          margin-top: 0.25rem;
        }
        .sd-weight-row {
          display: flex;
          align-items: stretch;
          gap: 0.6rem;
        }
        .sd-step-btn {
          width: 46px;
          flex-shrink: 0;
          border: 1px solid #e2e8f0;
          background: #f1f5f9;
          color: #334155;
          border-radius: 10px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s ease;
        }
        .sd-step-btn:hover {
          background: #e2e8f0;
          color: #0f172a;
        }
        .sd-weight-box {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0 1rem;
        }
        .sd-weight-box:focus-within {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }
        .sd-weight-box.has-error {
          border-color: #ef4444;
          background: #fef2f2;
        }
        .sd-weight-input {
          width: 5.5rem;
          border: none;
          outline: none;
          background: transparent;
          text-align: center;
          font-size: 1.1rem;
          font-weight: 700;
          color: #0f172a;
          font-family: inherit;
          padding: 0.7rem 0;
          -moz-appearance: textfield;
        }
        .sd-weight-input::-webkit-outer-spin-button,
        .sd-weight-input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .sd-weight-unit {
          font-size: 0.85rem;
          font-weight: 600;
          color: #64748b;
        }
        .sd-branch-header-title {
          font-size: 1rem;
          font-weight: 700;
          color: #1a263b;
          margin-bottom: 2px;
        }
        .sd-branch-sub {
          font-size: 0.8125rem;
          color: #64748b;
          margin-bottom: 0.6rem;
        }
        .sd-branch-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .sd-branch-card {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 0.95rem 1.15rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #ffffff;
        }
        .sd-branch-card.selected {
          border: 1.5px solid #93c5fd;
          background: #fcfdfe;
        }
        .sd-branch-card.unsupported {
          border-color: #ef4444;
          background: #fef2f2;
        }
        .sd-branch-left {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }
        .sd-branch-icon {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: #f1f5f9;
          color: #64748b;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .sd-branch-icon.selected {
          background: #e0ecfe;
          color: #2563eb;
        }
        .sd-branch-card.unsupported .sd-branch-icon {
          background: #fee2e2;
          color: #dc2626;
        }
        .sd-branch-kicker {
          font-size: 0.72rem;
          font-weight: 700;
          color: #2563eb;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .sd-branch-card.unsupported .sd-branch-kicker {
          color: #dc2626;
        }
        .sd-branch-name {
          font-size: 0.875rem;
          font-weight: 700;
          color: #1a263b;
        }
        .sd-branch-addr {
          font-size: 0.8125rem;
          color: #64748b;
          margin-top: 2px;
        }
        .sd-branch-check {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: 999px;
          background: #dcfce7;
          flex-shrink: 0;
        }
        .sd-quote-breakdown-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          font-size: 0.8125rem;
          color: #334155;
        }
        .sd-quote-meta-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
        }
        .sd-price-box {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          padding-top: 0.75rem;
          border-top: 1px solid #f1f5f9;
        }
        .sd-fee-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .sd-fee-label {
          font-size: 0.875rem;
          color: #64748b;
          font-weight: 500;
        }
        .sd-fee-amount {
          font-size: 1.6rem;
          font-weight: 800;
          color: #1a263b;
          letter-spacing: -0.02em;
        }
        .sd-fee-placeholder {
          font-size: 0.875rem;
          font-weight: 600;
          color: #64748b;
          letter-spacing: 0;
        }
        .sd-next-row {
          display: flex;
          justify-content: flex-end;
        }
        .sd-next-row .sd-submit-btn {
          width: auto;
          min-width: 220px;
          padding: 0.9rem 2.25rem;
        }
        .sd-submit-btn {
          width: 100%;
          background: #2563eb;
          color: #ffffff;
          border: none;
          border-radius: 11px;
          padding: 0.9rem;
          font-size: 0.85rem;
          font-weight: 700;
          cursor: pointer;
        }
        .sd-submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .sd-screenshot-error {
          background: #fef2f2;
          border: 1px solid #fecdd3;
          border-radius: 10px;
          padding: 0.85rem 1rem;
          color: #be123c;
          font-size: 0.84rem;
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          margin-bottom: 1.25rem;
        }
        .sd-review-grid {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 2rem;
          align-items: flex-start;
        }
        .sd-review-summary-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.75rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .sd-review-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1rem;
          font-size: 0.88rem;
        }
        .sd-review-label {
          color: #64748b;
          font-weight: 500;
        }
        .sd-review-value {
          color: #0f172a;
          font-weight: 600;
          text-align: right;
        }
        .sd-review-divider {
          height: 1px;
          background: #e2e8f0;
          margin: 0.35rem 0;
        }
        .sd-review-total-label {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
        }
        .sd-review-total-amount {
          font-size: 1.4rem;
          font-weight: 800;
          color: #16a34a;
        }
        .sd-review-actions-panel {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .sd-verification-note {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.8rem;
          color: #16a34a;
          font-weight: 600;
        }
        .sd-secondary-btn {
          width: 100%;
          background: #f1f5f9;
          color: #334155;
          border: 1px solid #e2e8f0;
          border-radius: 11px;
          padding: 0.85rem;
          font-size: 0.8125rem;
          font-weight: 600;
          cursor: pointer;
        }
        @media (max-width: 1180px) {
          .sd-pair-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 992px) {
          .sd-review-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 640px) {
          .sd-size-grid,
          .sd-option-grid {
            grid-template-columns: 1fr 1fr;
          }
          .sd-next-row .sd-submit-btn {
            width: 100%;
          }
          .sd-card-panel {
            padding: 1.35rem 1.15rem;
          }
        }
      `}</style>
    </div>
  );
}
