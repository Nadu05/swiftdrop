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
  Truck,
  CreditCard,
  Banknote,
  MapPin,
  Package,
  LogIn,
  Phone,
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

/**
 * Sri Lankan mobile number. The form shows a fixed "+94" and the customer types only the
 * other 9 digits (e.g. 771234567); the "+94" is added back when the order is sent.
 */
const SL_MOBILE_PREFIX = '+94';
const SL_MOBILE_DIGITS = 9;

/**
 * Keeps only digits, at most 9 (typing, pasting or autofill can't put anything else in).
 * A pasted full number (+94 77 123 4567 or 077 123 4567) drops its 94 / leading 0.
 */
function sanitizeMobileDigits(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length >= 11 && digits.startsWith('94')) digits = digits.slice(2);
  return digits.replace(/^0+/, '').slice(0, SL_MOBILE_DIGITS);
}

/** A saved number such as +94771234567, 94771234567 or 0771234567 -> its 9 digits ('' if it isn't one). */
function toMobileDigits(phone?: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('94')) digits = digits.slice(2);
  else if (digits.length === 10 && digits.startsWith('0')) digits = digits.slice(1);
  return /^7\d{8}$/.test(digits) ? digits : '';
}

/** '771234567' -> '+94 77 123 4567' (review step). */
function formatMobile(digits?: string): string {
  const d = digits || '';
  if (d.length !== SL_MOBILE_DIGITS) return d ? `${SL_MOBILE_PREFIX} ${d}` : '';
  return `${SL_MOBILE_PREFIX} ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
}

const ADDRESS_MIN = 5;
const ADDRESS_MAX = 500;
const NAME_MIN = 2;
const NAME_MAX = 100;
const DESCRIPTION_MAX = 200;
const INSTRUCTIONS_MAX = 250;
const MIN_WEIGHT_KG = 0.1;
const MAX_WEIGHT_KG = 500;
const COD_MAX = 500000;

const HAS_LETTER = /\p{L}/u;
/** Letters (any language, with Sinhala/Tamil vowel signs), spaces, and . ' - between name parts. */
const NAME_REGEX = /^\p{L}[\p{L}\p{M}\s.'-]*$/u;

/** The 9 digits after +94: required, digits only, exactly 9, and a mobile number starts with 7. */
function mobileDigitsSchema(who: 'sender' | 'recipient') {
  return z
    .string()
    .trim()
    .min(1, `Please enter the ${who} mobile number`)
    .regex(/^\d+$/, 'Mobile number can contain digits only')
    .length(SL_MOBILE_DIGITS, `Enter all ${SL_MOBILE_DIGITS} digits after +94 (e.g. 77 123 4567)`)
    .regex(/^7/, 'A Sri Lankan mobile number starts with 7 after +94 (e.g. 77 123 4567)');
}

function addressSchema(which: 'pickup' | 'destination') {
  return z
    .string()
    .trim()
    .min(1, `Please enter the ${which} address`)
    .min(ADDRESS_MIN, `Please enter a valid ${which} address (at least ${ADDRESS_MIN} characters)`)
    .max(ADDRESS_MAX, `Address cannot be longer than ${ADDRESS_MAX} characters`)
    .regex(HAS_LETTER, `Please enter a valid ${which} address (street or landmark name)`);
}

function nameSchema(who: 'sender' | 'recipient') {
  return z
    .string()
    .trim()
    .min(1, `Please enter the ${who} name`)
    .min(NAME_MIN, `Name must be at least ${NAME_MIN} characters`)
    .max(NAME_MAX, `Name cannot be longer than ${NAME_MAX} characters`)
    .regex(NAME_REGEX, "Name can contain letters, spaces, dots, apostrophes and hyphens only");
}

const bookingSchema = z
  .object({
    pickupAddress: addressSchema('pickup'),
    pickupPostalCode: z
      .string()
      .trim()
      .regex(POSTAL_CODE_REGEX, 'Please select a valid 5-digit pickup postal code'),
    pickupContactName: nameSchema('sender'),
    pickupContactPhone: mobileDigitsSchema('sender'),
    dropoffAddress: addressSchema('destination'),
    dropoffPostalCode: z
      .string()
      .trim()
      .regex(POSTAL_CODE_REGEX, 'Please select a valid 5-digit destination postal code'),
    dropoffContactName: nameSchema('recipient'),
    dropoffContactPhone: mobileDigitsSchema('recipient'),
    parcelDescription: z
      .string()
      .trim()
      .min(1, 'Please describe the parcel contents')
      .min(2, 'Description must be at least 2 characters')
      .max(DESCRIPTION_MAX, `Description cannot be longer than ${DESCRIPTION_MAX} characters`)
      .regex(HAS_LETTER, 'Please describe the parcel contents in words (e.g. Documents, Clothing)'),
    parcelSize: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'EXTRA_LARGE'], {
      message: 'Please select a parcel size',
    }),
    weightKg: z
      .number({ message: 'Please enter a valid parcel weight in kg' })
      .min(MIN_WEIGHT_KG, `Parcel weight must be at least ${MIN_WEIGHT_KG} kg`)
      .max(MAX_WEIGHT_KG, `Parcel weight cannot exceed ${MAX_WEIGHT_KG} kg`),
    pickupMethod: z.enum(['COURIER_PICKUP', 'BRANCH_DROPOFF'], {
      message: 'Please choose a pickup method',
    }),
    paymentMethod: z.enum(['PREPAID', 'COD'], { message: 'Please choose a payment method' }),
    codAmount: z
      .number({ message: 'Please enter a valid COD amount' })
      .min(0, 'COD amount cannot be negative'),
    paymentConfirmationToken: z.string().optional(),
    deliveryInstructions: z
      .string()
      .trim()
      .max(INSTRUCTIONS_MAX, `Instructions cannot be longer than ${INSTRUCTIONS_MAX} characters`)
      .optional(),
  })
  .superRefine((values, ctx) => {
    if (values.paymentMethod === 'COD') {
      const amount = values.codAmount;
      let message: string | undefined;
      if (!amount || amount <= 0) {
        message = 'Please enter the Cash on Delivery (COD) collection amount (> 0 LKR)';
      } else if (amount > COD_MAX) {
        message = `COD amount cannot exceed LKR ${COD_MAX.toLocaleString('en-LK')}`;
      } else if (Math.round(amount * 100) !== amount * 100) {
        message = 'COD amount can have at most 2 decimal places';
      }
      if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['codAmount'], message });
    }

    // Pickup and drop-off can't be the same place.
    const sameAddress =
      values.pickupAddress.trim().toLowerCase().replace(/\s+/g, ' ') ===
      values.dropoffAddress.trim().toLowerCase().replace(/\s+/g, ' ');
    if (values.pickupAddress.trim() && sameAddress && values.pickupPostalCode === values.dropoffPostalCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dropoffAddress'],
        message: 'Destination address must be different from the pickup address',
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

/** 'Sanduni Bandara' -> 'SB' (review step avatars) */
function reviewInitials(name?: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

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

  /** A mobile input: whatever is typed or pasted is reduced to at most 9 digits before the form sees it. */
  const mobileField = (name: 'pickupContactPhone' | 'dropoffContactPhone') => {
    const field = register(name);
    return {
      ...field,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        e.target.value = sanitizeMobileDigits(e.target.value);
        return field.onChange(e);
      },
    };
  };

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
      const profileMobile = toMobileDigits(profile.phone);
      if (profileMobile && !watchedValues.pickupContactPhone) {
        setValue('pickupContactPhone', profileMobile, { shouldValidate: true });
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

  // COD: auto-fill the amount collected from the recipient with the calculated estimated delivery fee,
  // and keep it in step whenever the quote is recalculated.
  const quotedFee = quote?.estimatedFee;
  useEffect(() => {
    if (watchedValues.paymentMethod !== 'COD' || quotedFee === undefined || quotedFee === null) return;
    const amount = Math.round(Number(quotedFee) * 100) / 100;
    if (Number.isFinite(amount) && getValues('codAmount') !== amount) {
      setValue('codAmount', amount, { shouldValidate: true });
    }
  }, [watchedValues.paymentMethod, quotedFee, getValues, setValue]);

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
        pickupContactPhone: `${SL_MOBILE_PREFIX}${values.pickupContactPhone.trim()}`,
        dropoffAddress: values.dropoffAddress.trim(),
        dropoffPostalCode: values.dropoffPostalCode.trim(),
        dropoffCity: selectedDropoffArea?.areaName,
        dropoffContactName: values.dropoffContactName.trim(),
        dropoffContactPhone: `${SL_MOBILE_PREFIX}${values.dropoffContactPhone.trim()}`,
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

  // Review step values
  const pickupAreaName = selectedPickupArea?.areaName || '';
  const dropoffAreaName = selectedDropoffArea?.areaName || '';
  const pickupAreaMeta = [watchedValues.pickupPostalCode, selectedPickupArea?.districtName && `${selectedPickupArea.districtName} District`]
    .filter(Boolean)
    .join(' · ');
  const dropoffAreaMeta = [watchedValues.dropoffPostalCode, selectedDropoffArea?.districtName && `${selectedDropoffArea.districtName} District`]
    .filter(Boolean)
    .join(' · ');
  const reviewOriginBranch = quote?.originBranch?.branchName || originBranch?.branchName || '';
  const reviewDestinationBranch = quote?.destinationBranch?.branchName || destinationBranch?.branchName || '';
  const reviewSizeLabel =
    PARCEL_SIZE_OPTIONS.find((opt) => opt.value === watchedValues.parcelSize)?.label || watchedValues.parcelSize;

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
                          maxLength={NAME_MAX}
                          autoComplete="name"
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
                        <div className={`sd-phone-box ${errors.pickupContactPhone ? 'has-error' : ''}`}>
                          <span className="sd-phone-prefix" aria-hidden="true">{SL_MOBILE_PREFIX}</span>
                          <input
                            id="pickupContactPhone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="771234567"
                            aria-label="Sender mobile number, 9 digits after +94"
                            {...mobileField('pickupContactPhone')}
                          />
                        </div>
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
                          maxLength={NAME_MAX}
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
                        <div className={`sd-phone-box ${errors.dropoffContactPhone ? 'has-error' : ''}`}>
                          <span className="sd-phone-prefix" aria-hidden="true">{SL_MOBILE_PREFIX}</span>
                          <input
                            id="dropoffContactPhone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="719876543"
                            aria-label="Recipient mobile number, 9 digits after +94"
                            {...mobileField('dropoffContactPhone')}
                          />
                        </div>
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
                      maxLength={DESCRIPTION_MAX}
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
                        step="0.01"
                        min="1"
                        max={COD_MAX}
                        placeholder="Calculated from the estimated delivery fee"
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
                <div className="sd-intro-block sd-rv-intro">
                  <h2 className="sd-section-heading">Review your delivery</h2>
                  <p className="sd-section-subheading">
                    Confirm your booking details and dispatch with SwiftDrop.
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

                {/* Review card */}
                <div className="sd-rv-card">
                  <div className="sd-rv-hero">
                    <div className="sd-rv-hero__icon">
                      {watchedValues.pickupMethod === 'BRANCH_DROPOFF' ? <Building2 size={24} /> : <Truck size={24} />}
                    </div>
                    <h3 className="sd-rv-hero__title">
                      {watchedValues.pickupMethod === 'BRANCH_DROPOFF'
                        ? `Drop off your parcel at ${reviewOriginBranch || 'your origin branch'}`
                        : 'Your courier is ready to pick up your parcel'}
                    </h3>
                  </div>

                  {/* Route: pickup -> delivery, side by side */}
                  <div className="sd-rv-route">
                    <div className="sd-rv-stop">
                      <span className="sd-rv-stop__pin sd-rv-stop__pin--pickup">
                        <MapPin size={14} />
                      </span>
                      <div className="sd-rv-stop__body">
                        <div className="sd-rv-stop__label">
                          Pickup
                          {pickupAreaName && <span className="sd-rv-chip">{pickupAreaName}</span>}
                        </div>
                        <div className="sd-rv-stop__address">{reviewOriginBranch || 'Resolved on submission'}</div>
                        {pickupAreaMeta && <div className="sd-rv-stop__meta">{pickupAreaMeta}</div>}
                      </div>
                    </div>
                    <div className="sd-rv-stop">
                      <span className="sd-rv-stop__pin sd-rv-stop__pin--drop">
                        <MapPin size={14} />
                      </span>
                      <div className="sd-rv-stop__body">
                        <div className="sd-rv-stop__label">
                          Delivery
                          {dropoffAreaName && <span className="sd-rv-chip">{dropoffAreaName}</span>}
                        </div>
                        <div className="sd-rv-stop__address">{reviewDestinationBranch || 'Resolved on submission'}</div>
                        {dropoffAreaMeta && <div className="sd-rv-stop__meta">{dropoffAreaMeta}</div>}
                      </div>
                    </div>
                  </div>

                  {/* Sender / Recipient */}
                  <div className="sd-rv-people">
                    {(
                      [
                        {
                          role: 'Sender',
                          name: watchedValues.pickupContactName,
                          phone: formatMobile(watchedValues.pickupContactPhone),
                          address: watchedValues.pickupAddress,
                        },
                        {
                          role: 'Recipient',
                          name: watchedValues.dropoffContactName,
                          phone: formatMobile(watchedValues.dropoffContactPhone),
                          address: watchedValues.dropoffAddress,
                        },
                      ] as const
                    ).map((p) => (
                      <div key={p.role} className="sd-rv-tile sd-rv-person">
                        <span className="sd-rv-avatar">{reviewInitials(p.name)}</span>
                        <div className="sd-rv-tile__body">
                          <div className="sd-rv-tile__label">{p.role}</div>
                          <div className="sd-rv-tile__value">{p.name}</div>
                          <div className="sd-rv-tile__sub">
                            <Phone size={12} aria-hidden="true" /> {p.phone}
                          </div>
                          <div className="sd-rv-tile__sub sd-rv-tile__sub--address">
                            <MapPin size={12} aria-hidden="true" />
                            <span>{p.address}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Parcel category / Cargo / Handling branch */}
                  <div className="sd-rv-facts">
                    <div className="sd-rv-tile">
                      <span className="sd-rv-tile__icon">
                        <Package size={16} />
                      </span>
                      <div className="sd-rv-tile__body">
                        <div className="sd-rv-tile__label">Parcel Category</div>
                        <div className="sd-rv-tile__value">
                          {reviewSizeLabel} ({Number(watchedValues.weightKg || 0).toFixed(1)} kg)
                        </div>
                      </div>
                    </div>
                    <div className="sd-rv-tile">
                      <span className="sd-rv-tile__icon">
                        <Archive size={16} />
                      </span>
                      <div className="sd-rv-tile__body">
                        <div className="sd-rv-tile__label">Cargo</div>
                        <div className="sd-rv-tile__value">{watchedValues.parcelDescription || '—'}</div>
                      </div>
                    </div>
                    <div className="sd-rv-tile">
                      <span className="sd-rv-tile__icon">
                        <Home size={16} />
                      </span>
                      <div className="sd-rv-tile__body">
                        <div className="sd-rv-tile__label">Handling Branch</div>
                        <div className="sd-rv-tile__value">{reviewOriginBranch || 'Resolved on submission'}</div>
                      </div>
                    </div>
                  </div>

                  {/* Total */}
                  <div className="sd-rv-total">
                    <div>
                      <div className="sd-rv-total__label">Total Delivery Fee</div>
                      <div className="sd-rv-total__sub">
                        {watchedValues.paymentMethod === 'COD'
                          ? `Cash on Delivery · collect LKR ${Number(watchedValues.codAmount || 0).toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })} from recipient`
                          : 'Prepaid'}
                      </div>
                    </div>
                    <div className="sd-rv-total__amount">
                      {quote?.currency || 'LKR'}{' '}
                      {Number(quote?.estimatedFee || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="sd-rv-actions">
                    <button
                      type="submit"
                      disabled={createOrderMutation.isPending || submitError?.status === 422}
                      className="sd-rv-btn sd-rv-btn--primary"
                    >
                      {createOrderMutation.isPending ? (
                        <>
                          <Loader2 size={16} className="animate-spin" /> Creating Order...
                        </>
                      ) : (
                        <>Confirm booking &amp; dispatch</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        createOrderMutation.reset();
                        setStep(1);
                      }}
                      disabled={createOrderMutation.isPending}
                      className="sd-rv-btn sd-rv-btn--secondary"
                    >
                      Back to edit details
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
        /* Mobile number: fixed +94 prefix, customer types the other 9 digits */
        .sd-phone-box {
          display: flex;
          align-items: stretch;
          width: 100%;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          overflow: hidden;
          transition: all 0.15s ease;
        }
        .sd-phone-box:focus-within {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
        }
        .sd-phone-box.has-error {
          border-color: #ef4444;
          background: #fef2f2;
        }
        .sd-phone-prefix {
          display: flex;
          align-items: center;
          padding: 0 0.85rem;
          border-right: 1px solid #e2e8f0;
          font-size: 0.85rem;
          font-weight: 600;
          color: #334155;
          user-select: none;
        }
        .sd-phone-box input {
          flex: 1;
          min-width: 0;
          border: 0;
          background: transparent;
          padding: 0.8rem 1rem;
          font-size: 0.85rem;
          color: #1a263b;
          outline: none;
          font-family: inherit;
          letter-spacing: 0.04em;
        }
        .sd-phone-box input::placeholder {
          color: #94a3b8;
          letter-spacing: normal;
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
        .sd-review-divider {
          height: 1px;
          background: #e2e8f0;
          margin: 0.35rem 0;
        }
        /* ---- Step 2: Review card ---- */
        .sd-rv-intro {
          text-align: center;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          margin-bottom: 1.5rem;
        }
        .sd-step2-layout > .sd-screenshot-error {
          max-width: 820px;
          margin-left: auto;
          margin-right: auto;
        }
        .sd-rv-card {
          max-width: 820px;
          margin: 0 auto;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
          padding: 1.75rem 2.1rem 2rem;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .sd-rv-hero {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.85rem;
          text-align: center;
        }
        .sd-rv-hero__icon {
          width: 72px;
          height: 72px;
          border-radius: 50%;
          background: #e8f0fe;
          box-shadow: 0 0 0 6px #f3f7ff;
          color: #2563eb;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .sd-rv-hero__title {
          margin: 0;
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
        }
        .sd-rv-route {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          /* Same column grid as the Sender / Recipient tiles below, so Delivery lines up with Recipient */
          padding: 1.1rem 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          align-items: center;
          gap: 1rem;
        }
        .sd-rv-stop {
          display: flex;
          align-items: flex-start;
          gap: 0.8rem;
          min-width: 0;
          padding: 0 1.1rem;
        }
        .sd-rv-stop__pin {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .sd-rv-stop__pin--pickup {
          background: #e8f0fe;
          color: #2563eb;
        }
        .sd-rv-stop__pin--drop {
          background: #dcfce7;
          color: #16a34a;
        }
        .sd-rv-stop__body {
          min-width: 0;
          padding-top: 0.2rem;
        }
        .sd-rv-stop__label {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #64748b;
        }
        .sd-rv-chip {
          padding: 2px 8px;
          border-radius: 9999px;
          background: #e8f0fe;
          color: #2563eb;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0;
          text-transform: none;
        }
        .sd-rv-stop__address {
          margin-top: 0.3rem;
          font-size: 0.9rem;
          font-weight: 600;
          color: #0f172a;
          word-break: break-word;
        }
        .sd-rv-stop__meta {
          margin-top: 0.15rem;
          font-size: 0.75rem;
          color: #64748b;
        }
        .sd-rv-people {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
        }
        .sd-rv-facts {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1rem;
        }
        .sd-rv-tile {
          display: flex;
          align-items: center;
          gap: 0.8rem;
          padding: 0.9rem 1rem;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          min-width: 0;
        }
        .sd-rv-person {
          padding: 1rem 1.1rem;
          align-items: flex-start;
        }
        .sd-rv-tile__sub--address {
          align-items: flex-start;
          line-height: 1.4;
          word-break: break-word;
        }
        .sd-rv-tile__sub--address svg {
          flex-shrink: 0;
          margin-top: 2px;
        }
        .sd-rv-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #e8f0fe;
          color: #2563eb;
          font-size: 0.8rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .sd-rv-tile__icon {
          width: 34px;
          height: 34px;
          border-radius: 9px;
          background: #e8f0fe;
          color: #2563eb;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .sd-rv-tile__body {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
        }
        .sd-rv-tile__label {
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #64748b;
        }
        .sd-rv-tile__value {
          font-size: 0.88rem;
          font-weight: 600;
          color: #0f172a;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .sd-rv-tile__sub {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.76rem;
          color: #64748b;
        }
        .sd-rv-total {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 1.25rem 1.4rem;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-left: 4px solid #16a34a;
          border-radius: 12px;
        }
        .sd-rv-total__label {
          font-size: 0.95rem;
          font-weight: 700;
          color: #0f172a;
        }
        .sd-rv-total__sub {
          margin-top: 0.15rem;
          font-size: 0.75rem;
          color: #64748b;
        }
        .sd-rv-total__amount {
          font-size: 1.6rem;
          font-weight: 800;
          color: #16a34a;
          white-space: nowrap;
        }
        .sd-rv-actions {
          display: grid;
          grid-template-columns: 1.65fr 1fr;
          gap: 1rem;
        }
        .sd-rv-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          padding: 0.95rem 1rem;
          border-radius: 10px;
          font-size: 0.875rem;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s;
        }
        .sd-rv-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .sd-rv-btn--primary {
          background: #2563eb;
          color: #ffffff;
          border: none;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        }
        .sd-rv-btn--primary:hover:not(:disabled) {
          background: #1d4ed8;
        }
        .sd-rv-btn--secondary {
          background: #f1f5f9;
          color: #334155;
          border: 1px solid #e2e8f0;
          font-weight: 600;
        }
        .sd-rv-btn--secondary:hover:not(:disabled) {
          background: #e2e8f0;
        }
        @media (max-width: 1180px) {
          .sd-pair-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 992px) {
          .sd-rv-facts {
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
          .sd-rv-card {
            padding: 1.35rem 1.15rem;
          }
          .sd-rv-people,
          .sd-rv-actions,
          .sd-rv-route {
            grid-template-columns: 1fr;
          }
          .sd-rv-total {
            flex-direction: column;
            align-items: flex-start;
          }
        }
      `}</style>
    </div>
  );
}
