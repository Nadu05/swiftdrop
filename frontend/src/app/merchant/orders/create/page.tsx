'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  MapPin,
  Package,
  PlusCircle,
  RefreshCw,
  Truck,
  User,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { createOrder } from '@/api/services/orders.api';
import { fetchMyMerchantApplications } from '@/api/services/organization.api';
import type { CreateOrderRequest, CreateOrderResponse } from '@/types/order.types';
import type { MerchantApplicationResponse } from '@/types/organization.types';

const orderSchema = z.object({
  // Recipient
  dropoffContactName: z.string().min(2, 'Recipient name is required'),
  dropoffContactPhone: z.string().min(9, 'Recipient phone is required'),
  dropoffContactEmail: z.string().email().optional().or(z.literal('')),

  // Pickup
  pickupAddress: z.string().min(5, 'Pickup address is required'),
  pickupCity: z.string().min(2, 'Pickup city is required'),
  pickupPostalCode: z.string().optional(),
  pickupContactName: z.string().min(2, 'Pickup contact name is required'),
  pickupContactPhone: z.string().min(9, 'Pickup contact phone is required'),

  // Delivery
  dropoffAddress: z.string().min(5, 'Delivery address is required'),
  dropoffCity: z.string().min(2, 'Delivery city is required'),
  dropoffPostalCode: z.string().optional(),
  deliveryInstructions: z.string().optional(),

  // Parcel
  parcelDescription: z.string().min(2, 'Parcel description is required'),
  parcelSize: z.enum(['SMALL', 'MEDIUM', 'LARGE', 'EXTRA_LARGE']),
  weightKg: z.number().min(0.1, 'Weight must be at least 0.1 kg').max(100),
  fragile: z.boolean().optional(),

  // Payment
  paymentMethod: z.enum(['COD', 'PREPAID']),
  codAmount: z.number().min(0).optional(),
});

type OrderFormValues = z.infer<typeof orderSchema>;

export default function MerchantCreateOrderPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [successOrder, setSuccessOrder] = useState<CreateOrderResponse | null>(null);

  const { data: applications = [], isLoading: appsLoading } = useQuery<MerchantApplicationResponse[]>({
    queryKey: ['merchant', 'applications', 'my', user?.userId],
    queryFn: fetchMyMerchantApplications,
    enabled: !!user?.userId,
    retry: false,
  });

  const isApproved = applications.some((a) => a.status === 'APPROVED');
  const latestApp = applications[0] || null;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    reset,
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      parcelSize: 'MEDIUM',
      paymentMethod: 'COD',
      fragile: false,
      weightKg: 1,
    },
  });

  const paymentMethod = watch('paymentMethod');

  const createMutation = useMutation({
    mutationFn: (payload: CreateOrderRequest) => createOrder(payload),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
      setSuccessOrder(data);
      reset();
    },
  });

  const onSubmit = (values: OrderFormValues) => {
    const payload: CreateOrderRequest = {
      orderSourceType: 'MERCHANT',
      pickupMethod: 'COURIER_PICKUP',
      paymentMethod: values.paymentMethod,
      codAmount: values.paymentMethod === 'COD' ? values.codAmount : undefined,
      pickupAddress: values.pickupAddress,
      pickupCity: values.pickupCity,
      pickupPostalCode: values.pickupPostalCode || '00000',
      pickupContactName: values.pickupContactName,
      pickupContactPhone: values.pickupContactPhone,
      dropoffAddress: values.dropoffAddress,
      dropoffCity: values.dropoffCity,
      dropoffPostalCode: values.dropoffPostalCode || '00000',
      dropoffContactName: values.dropoffContactName,
      dropoffContactPhone: values.dropoffContactPhone,
      dropoffContactEmail: values.dropoffContactEmail || undefined,
      parcelDescription: values.parcelDescription,
      parcelSize: values.parcelSize,
      weightKg: values.weightKg,
      fragile: values.fragile,
      deliveryInstructions: values.deliveryInstructions || undefined,
    };
    createMutation.mutate(payload);
  };

  if (appsLoading) {
    return (
      <div className="max-w-3xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <RefreshCw className="h-7 w-7 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">Verifying merchant status…</p>
          <p className="text-xs text-slate-500 mt-1">Checking approval permissions before loading form</p>
        </div>
      </div>
    );
  }

  if (!isApproved) {
    const isPending = latestApp?.status === 'PENDING' || latestApp?.status === 'MORE_INFORMATION_REQUIRED';
    return (
      <div className="max-w-3xl mx-auto py-8">
        <div
          className={`bg-white rounded-2xl border p-8 shadow-xs border-l-4 ${
            isPending ? 'border-slate-200 border-l-amber-500' : 'border-slate-200 border-l-rose-500'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                isPending
                  ? 'bg-amber-50 text-amber-600 border-amber-200'
                  : 'bg-rose-50 text-rose-600 border-rose-200'
              }`}
            >
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 mb-2">Order Creation Restricted</h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isPending
                  ? 'Your merchant application is pending Main Admin approval. Order creation will be enabled automatically once your application is approved.'
                  : latestApp?.status === 'REJECTED'
                    ? `Your merchant application was rejected. Reason: ${latestApp.rejectionReason || 'Please contact support.'}`
                    : 'Please complete your merchant registration to create orders.'}
              </p>
              <div className="mt-5 flex gap-3">
                <Link href="/merchant/dashboard" className="merchant-primary-btn">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Go to Dashboard</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (successOrder) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-6 shadow-xs">
          <div className="flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-slate-900">Delivery Order Created!</h1>
            <p className="text-sm text-slate-500">
              Your merchant shipment has been successfully booked with the SwiftDrop Order Service.
            </p>
          </div>
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-left grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <span className="text-xs font-medium text-slate-500 block">Tracking Number</span>
              <p className="text-lg font-extrabold text-blue-600 font-mono mt-0.5">
                {successOrder.trackingNumber}
              </p>
            </div>
            <div>
              <span className="text-xs font-medium text-slate-500 block">Order ID</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{successOrder.id}</p>
            </div>
            <div>
              <span className="text-xs font-medium text-slate-500 block">Status</span>
              <span className="inline-flex mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                {successOrder.status}
              </span>
            </div>
            <div className="sm:col-span-2 pt-2 border-t border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Estimated Delivery Fee</span>
              <p className="text-base font-extrabold text-slate-900 mt-0.5">
                {successOrder.currency || 'LKR'} {Number(successOrder.deliveryFee ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center pt-1">
            <Link
              href={`/merchant/tracking?trackingNumber=${encodeURIComponent(successOrder.trackingNumber)}`}
              className="merchant-primary-btn"
            >
              <Compass className="h-4 w-4" />
              <span>Track Parcel</span>
            </Link>
            <Link
              href={`/merchant/orders/${successOrder.id}`}
              className="dispatcher-overview__refresh-btn"
            >
              <Package className="h-4 w-4" />
              <span>View Order Details</span>
            </Link>
            <button
              type="button"
              onClick={() => setSuccessOrder(null)}
              className="dispatcher-overview__refresh-btn"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Create Another Order</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dispatcher-overview max-w-4xl mx-auto">
      {/* Unified Header */}
      <header className="dispatcher-overview__header">
        <div className="flex items-start gap-3.5">
          <Link
            href="/merchant/orders"
            aria-label="Back to merchant orders"
            className="mt-0.5 w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 hover:border-slate-300 flex items-center justify-center shadow-xs transition-colors shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="dispatcher-overview__title-group">
            <h1 className="dispatcher-overview__title">Create Delivery Order</h1>
            <p className="dispatcher-overview__subtitle">
              Submit a new merchant delivery through SwiftDrop with courier pickup and live tracking.
            </p>
          </div>
        </div>
      </header>

      {createMutation.isError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3.5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <p className="text-sm text-rose-800 font-medium">
            {(createMutation.error as Error)?.message || 'Failed to create order. Please try again.'}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {/* Recipient Section */}
        <FormSection
          title="Recipient Information"
          subtitle="Customer receiving the delivery"
          icon={User}
          iconTone="bg-blue-50 text-blue-600 border-blue-100"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name *" error={errors.dropoffContactName?.message}>
              <input
                {...register('dropoffContactName')}
                placeholder="John Doe"
                className={inputCls(!!errors.dropoffContactName)}
              />
            </Field>
            <Field label="Phone Number *" error={errors.dropoffContactPhone?.message}>
              <input
                {...register('dropoffContactPhone')}
                type="tel"
                placeholder="+94 77 123 4567"
                className={inputCls(!!errors.dropoffContactPhone)}
              />
            </Field>
            <Field
              label="Email (optional)"
              error={errors.dropoffContactEmail?.message}
              className="sm:col-span-2"
            >
              <input
                {...register('dropoffContactEmail')}
                type="email"
                placeholder="recipient@example.com"
                className={inputCls(!!errors.dropoffContactEmail)}
              />
            </Field>
          </div>
        </FormSection>

        {/* Pickup Section */}
        <FormSection
          title="Pickup Details"
          subtitle="Where the SwiftDrop courier will collect this parcel"
          icon={MapPin}
          iconTone="bg-indigo-50 text-indigo-600 border-indigo-100"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Pickup Address *"
              error={errors.pickupAddress?.message}
              className="sm:col-span-2"
            >
              <input
                {...register('pickupAddress')}
                placeholder="123 Main Street, Colombo 03"
                className={inputCls(!!errors.pickupAddress)}
              />
            </Field>
            <Field label="City *" error={errors.pickupCity?.message}>
              <input
                {...register('pickupCity')}
                placeholder="Colombo"
                className={inputCls(!!errors.pickupCity)}
              />
            </Field>
            <Field label="Postal Code" error={undefined}>
              <input
                {...register('pickupPostalCode')}
                placeholder="00300 (optional)"
                className={inputCls(false)}
              />
            </Field>
            <Field label="Contact Name *" error={errors.pickupContactName?.message}>
              <input
                {...register('pickupContactName')}
                placeholder="Your name or staff name"
                className={inputCls(!!errors.pickupContactName)}
              />
            </Field>
            <Field label="Contact Phone *" error={errors.pickupContactPhone?.message}>
              <input
                {...register('pickupContactPhone')}
                type="tel"
                placeholder="+94 11 234 5678"
                className={inputCls(!!errors.pickupContactPhone)}
              />
            </Field>
          </div>
        </FormSection>

        {/* Delivery Section */}
        <FormSection
          title="Delivery Details"
          subtitle="Destination address and courier handover instructions"
          icon={Truck}
          iconTone="bg-emerald-50 text-emerald-600 border-emerald-100"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Delivery Address *"
              error={errors.dropoffAddress?.message}
              className="sm:col-span-2"
            >
              <input
                {...register('dropoffAddress')}
                placeholder="456 Delivery Road, Kandy"
                className={inputCls(!!errors.dropoffAddress)}
              />
            </Field>
            <Field label="City *" error={errors.dropoffCity?.message}>
              <input
                {...register('dropoffCity')}
                placeholder="Kandy"
                className={inputCls(!!errors.dropoffCity)}
              />
            </Field>
            <Field label="Postal Code" error={undefined}>
              <input
                {...register('dropoffPostalCode')}
                placeholder="20000 (optional)"
                className={inputCls(false)}
              />
            </Field>
            <Field
              label="Delivery Instructions (optional)"
              error={undefined}
              className="sm:col-span-2"
            >
              <input
                {...register('deliveryInstructions')}
                placeholder="Leave at reception, call before delivery…"
                className={inputCls(false)}
              />
            </Field>
          </div>
        </FormSection>

        {/* Parcel Section */}
        <FormSection
          title="Parcel Information"
          subtitle="Contents, size tier, weight, and handling requirements"
          icon={Package}
          iconTone="bg-amber-50 text-amber-600 border-amber-100"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="Parcel Description *"
              error={errors.parcelDescription?.message}
              className="sm:col-span-2"
            >
              <input
                {...register('parcelDescription')}
                placeholder="e.g. Electronics, Clothing, Documents"
                className={inputCls(!!errors.parcelDescription)}
              />
            </Field>
            <Field label="Parcel Size *" error={errors.parcelSize?.message}>
              <select {...register('parcelSize')} className={selectCls(!!errors.parcelSize)}>
                <option value="SMALL">Small (up to 1kg)</option>
                <option value="MEDIUM">Medium (1–5kg)</option>
                <option value="LARGE">Large (5–15kg)</option>
                <option value="EXTRA_LARGE">Extra Large (15kg+)</option>
              </select>
            </Field>
            <Field label="Weight (kg) *" error={errors.weightKg?.message}>
              <input
                {...register('weightKg', { valueAsNumber: true })}
                type="number"
                step="0.1"
                min="0.1"
                placeholder="1.5"
                className={inputCls(!!errors.weightKg)}
              />
            </Field>
            <div className="sm:col-span-2">
              <label
                htmlFor="fragile"
                className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-slate-300 cursor-pointer transition-colors"
              >
                <input
                  {...register('fragile')}
                  type="checkbox"
                  id="fragile"
                  className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer"
                />
                <div>
                  <span className="text-sm font-semibold text-slate-800 block">
                    Fragile Handling Required
                  </span>
                  <span className="text-xs text-slate-500">
                    Alert hub handlers and couriers that this parcel requires extra care
                  </span>
                </div>
              </label>
            </div>
          </div>
        </FormSection>

        {/* Payment Section */}
        <FormSection
          title="Payment & COD Information"
          subtitle="Select payment settlement method and cash-on-delivery amount"
          icon={CreditCard}
          iconTone="bg-cyan-50 text-cyan-600 border-cyan-100"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Payment Method *" error={errors.paymentMethod?.message}>
              <select {...register('paymentMethod')} className={selectCls(!!errors.paymentMethod)}>
                <option value="COD">Cash on Delivery (COD)</option>
                <option value="PREPAID">Prepaid</option>
              </select>
            </Field>
            {paymentMethod === 'COD' && (
              <Field label="COD Amount (LKR)" error={errors.codAmount?.message}>
                <input
                  {...register('codAmount', { valueAsNumber: true })}
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  className={inputCls(!!errors.codAmount)}
                />
              </Field>
            )}
          </div>
        </FormSection>

        {/* Submit Actions */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-end gap-3">
          <Link
            href="/merchant/orders"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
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
      </form>
    </div>
  );
}

function FormSection({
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
      <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  error,
  children,
  className = '',
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
      {children}
      {error && <p className="text-xs font-medium text-rose-600 mt-1.5">{error}</p>}
    </div>
  );
}

function inputCls(hasError: boolean) {
  return `w-full h-11 px-3.5 rounded-xl bg-white border ${
    hasError
      ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/15'
      : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'
  } text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition-all`;
}

function selectCls(hasError: boolean) {
  return `w-full h-11 px-3.5 rounded-xl bg-white border ${
    hasError
      ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/15'
      : 'border-slate-300 hover:border-slate-400 focus:border-blue-600 focus:ring-blue-600/15'
  } text-sm text-slate-900 focus:outline-none focus:ring-4 transition-all`;
}
