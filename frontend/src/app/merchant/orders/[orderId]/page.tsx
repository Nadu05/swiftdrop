'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Package,
  MapPin,
  User,
  Compass,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  TruckIcon,
  CreditCard,
  Info,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { getOrderById, cancelCustomerOrder } from '@/api/services/orders.api';
import type { DeliveryOrder, OrderTrackingEventDto } from '@/types/order.types';

const CANCELLABLE_STATUSES = ['CREATED', 'CONFIRMED'];

function getStatusStyle(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'DELIVERED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (
    [
      'CANCELLED',
      'DELIVERY_FAILED',
      'PENDING_DISPATCHER_DECISION',
      'RETURN_TO_SENDER',
      'RETURNED_TO_SENDER',
    ].includes(s)
  )
    return 'bg-rose-50 text-rose-700 border-rose-200';
  if (['CREATED', 'CONFIRMED'].includes(s)) return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

function formatDateTime(dateStr?: string): string {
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

function DetailRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex justify-between items-start gap-4 py-2.5 border-b border-slate-100 last:border-0">
      <span className="text-xs font-medium text-slate-500 shrink-0">{label}</span>
      <span className="text-xs text-slate-900 font-semibold text-right break-words">
        {value || '—'}
      </span>
    </div>
  );
}

function SectionCard({
  title,
  icon: Icon,
  iconTone = 'bg-blue-50 text-blue-600 border-blue-100',
  children,
}: {
  title: string;
  icon: React.ElementType;
  iconTone?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
      <div className="flex items-center gap-2.5 pb-3.5 mb-2 border-b border-slate-100">
        <div
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${iconTone}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">{title}</h3>
      </div>
      {children}
    </section>
  );
}

export default function MerchantOrderDetailPage() {
  const params = useParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const orderId = params?.orderId as string;

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!showCancelModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCancelModal(false);
        setCancelError(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showCancelModal]);

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<DeliveryOrder>({
    queryKey: ['merchant', 'order', orderId],
    queryFn: () => getOrderById(orderId),
    enabled: !!orderId && !!user?.userId,
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelCustomerOrder(orderId, cancelReason || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['merchant', 'order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
      setShowCancelModal(false);
      setCancelReason('');
      setCancelError(null);
    },
    onError: (err: Error) => {
      setCancelError(err?.message || 'Failed to cancel order. Please try again.');
    },
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs">
          <RefreshCw className="h-7 w-7 text-blue-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-slate-900 mt-3">Loading order details…</p>
          <p className="text-xs text-slate-500 mt-1">
            Fetching live shipment details from Order Service
          </p>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="max-w-4xl mx-auto py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Order Not Found</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {(error as Error)?.message || `Could not find order "${orderId}".`}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => refetch()}
              className="merchant-primary-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
            <Link href="/merchant/orders" className="dispatcher-overview__refresh-btn">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Orders</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const canCancel = CANCELLABLE_STATUSES.includes(order.status);
  const events: OrderTrackingEventDto[] = Array.isArray(order.trackingEvents)
    ? order.trackingEvents
    : [];

  return (
    <div className="dispatcher-overview max-w-5xl mx-auto">
      {/* Header */}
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
            <h1 className="dispatcher-overview__title font-mono">{order.trackingNumber}</h1>
            <p className="dispatcher-overview__subtitle">Order #{order.id}</p>
          </div>
        </div>

        <div className="dispatcher-overview__actions flex-wrap">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-bold border ${getStatusStyle(
              order.status
            )}`}
          >
            {order.status.replace(/_/g, ' ')}
          </span>
          <Link
            href={`/merchant/tracking?trackingNumber=${encodeURIComponent(order.trackingNumber)}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold transition-colors"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Track Parcel</span>
          </Link>
          {canCancel && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Cancel Order</span>
            </button>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Recipient */}
          <SectionCard
            title="Recipient Information"
            icon={User}
            iconTone="bg-blue-50 text-blue-600 border-blue-100"
          >
            <DetailRow label="Name" value={order.dropoffContactName} />
            <DetailRow label="Phone" value={order.dropoffContactPhone} />
            {order.dropoffContactEmail && (
              <DetailRow label="Email" value={order.dropoffContactEmail} />
            )}
          </SectionCard>

          {/* Pickup */}
          <SectionCard
            title="Pickup Details"
            icon={MapPin}
            iconTone="bg-indigo-50 text-indigo-600 border-indigo-100"
          >
            <DetailRow label="Address" value={order.pickupAddress} />
            {order.pickupCity && <DetailRow label="City" value={order.pickupCity} />}
            {order.pickupPostalCode && (
              <DetailRow label="Postal Code" value={order.pickupPostalCode} />
            )}
            <DetailRow label="Contact Name" value={order.pickupContactName} />
            <DetailRow label="Contact Phone" value={order.pickupContactPhone} />
            <DetailRow label="Pickup Method" value={order.pickupMethod?.replace(/_/g, ' ')} />
            {order.originBranchName && (
              <DetailRow label="Origin Branch" value={order.originBranchName} />
            )}
          </SectionCard>

          {/* Delivery */}
          <SectionCard
            title="Delivery Details"
            icon={TruckIcon}
            iconTone="bg-emerald-50 text-emerald-600 border-emerald-100"
          >
            <DetailRow label="Address" value={order.dropoffAddress} />
            {order.dropoffCity && <DetailRow label="City" value={order.dropoffCity} />}
            {order.dropoffPostalCode && (
              <DetailRow label="Postal Code" value={order.dropoffPostalCode} />
            )}
            {order.destinationBranchName && (
              <DetailRow label="Destination Branch" value={order.destinationBranchName} />
            )}
            {order.deliveryInstructions && (
              <DetailRow label="Instructions" value={order.deliveryInstructions} />
            )}
            {order.distanceKm != null && Number(order.distanceKm) > 0 && (
              <DetailRow label="Distance" value={`${order.distanceKm} km`} />
            )}
          </SectionCard>

          {/* Parcel */}
          <SectionCard
            title="Parcel Details"
            icon={Package}
            iconTone="bg-amber-50 text-amber-600 border-amber-100"
          >
            <DetailRow label="Description" value={order.parcelDescription} />
            <DetailRow label="Size" value={order.parcelSize} />
            <DetailRow
              label="Weight"
              value={order.weightKg != null ? `${order.weightKg} kg` : undefined}
            />
            <DetailRow label="Fragile" value={order.fragile ? 'Yes' : 'No'} />
            {order.declaredValue != null && Number(order.declaredValue) > 0 && (
              <DetailRow
                label="Declared Value"
                value={`${order.currency || 'LKR'} ${Number(order.declaredValue).toLocaleString()}`}
              />
            )}
          </SectionCard>

          {/* Payment */}
          <SectionCard
            title="Payment"
            icon={CreditCard}
            iconTone="bg-cyan-50 text-cyan-600 border-cyan-100"
          >
            <DetailRow label="Payment Method" value={order.paymentMethod?.replace(/_/g, ' ')} />
            <DetailRow
              label="Delivery Fee"
              value={`${order.currency || 'LKR'} ${Number(order.deliveryFee ?? 0).toLocaleString()}`}
            />
            {order.codAmount != null && Number(order.codAmount) > 0 && (
              <DetailRow
                label="COD Amount"
                value={`${order.currency || 'LKR'} ${Number(order.codAmount).toLocaleString()}`}
              />
            )}
            <DetailRow label="Payment Status" value={order.paymentStatus?.replace(/_/g, ' ')} />
          </SectionCard>

          {/* Proof of Delivery (when delivered / POD recorded) */}
          {(order.deliveredAt ||
            order.recipientConfirmedName ||
            order.signatureReference ||
            order.photoEvidenceUrl) && (
            <SectionCard
              title="Proof of Delivery"
              icon={CheckCircle2}
              iconTone="bg-emerald-50 text-emerald-600 border-emerald-100"
            >
              {order.deliveredAt && (
                <DetailRow label="Delivered At" value={formatDateTime(order.deliveredAt)} />
              )}
              {order.recipientConfirmedName && (
                <DetailRow label="Received By" value={order.recipientConfirmedName} />
              )}
              {order.signatureReference && (
                <DetailRow
                  label="Signature Reference"
                  value={<span className="font-mono text-xs">{order.signatureReference}</span>}
                />
              )}
              {order.photoEvidenceUrl && (
                <DetailRow
                  label="Photo Evidence"
                  value={
                    <a
                      href={order.photoEvidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline font-semibold"
                    >
                      View Proof Photo
                    </a>
                  }
                />
              )}
            </SectionCard>
          )}
        </div>

        {/* Right Column: Timeline + Meta */}
        <div className="space-y-5">
          {/* Order Meta */}
          <SectionCard
            title="Order Information"
            icon={Info}
            iconTone="bg-slate-100 text-slate-600 border-slate-200"
          >
            <DetailRow
              label="Order ID"
              value={<span className="font-mono text-xs">{order.id}</span>}
            />
            <DetailRow label="Source" value={order.orderSourceType} />
            <DetailRow label="Created" value={formatDateTime(order.createdAt)} />
            <DetailRow label="Updated" value={formatDateTime(order.updatedAt)} />
            {order.courierName && <DetailRow label="Courier" value={order.courierName} />}
            {order.courierPhone && <DetailRow label="Courier Phone" value={order.courierPhone} />}
            {order.courierVehicle && (
              <DetailRow label="Courier Vehicle" value={order.courierVehicle} />
            )}
            {order.cancellationReason && (
              <DetailRow label="Cancellation Reason" value={order.cancellationReason} />
            )}
          </SectionCard>

          {/* Tracking Timeline */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2.5 pb-3.5 mb-5 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <Clock className="h-4 w-4" />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Tracking Timeline
              </h3>
            </div>

            {events.length === 0 ? (
              <div className="text-center py-6">
                <Package className="h-7 w-7 text-slate-400 mx-auto mb-2" />
                <p className="text-xs text-slate-500">No tracking events yet</p>
              </div>
            ) : (
              <ol className="relative border-l border-slate-200 ml-2 space-y-5">
                {[...events].reverse().map((event, idx) => {
                  const isFirst = idx === 0;
                  return (
                    <li key={idx} className="ml-5">
                      <span
                        className={`absolute -left-[9px] flex items-center justify-center w-4 h-4 rounded-full border ${
                          isFirst
                            ? 'bg-blue-600 border-blue-600'
                            : 'bg-slate-100 border-slate-300'
                        }`}
                      >
                        {isFirst ? (
                          <CheckCircle2 className="h-2.5 w-2.5 text-white" />
                        ) : (
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        )}
                      </span>
                      <div>
                        <p
                          className={`text-xs font-bold ${
                            isFirst ? 'text-blue-700' : 'text-slate-700'
                          }`}
                        >
                          {event.statusLabel || event.status.replace(/_/g, ' ')}
                        </p>
                        {event.location && (
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="h-2.5 w-2.5 text-slate-400" />
                            {event.location}
                          </p>
                        )}
                        {event.description && (
                          <p className="text-[11px] text-slate-600 mt-0.5">{event.description}</p>
                        )}
                        {event.timestamp && (
                          <p className="text-[11px] text-slate-400 mt-1">
                            {formatDateTime(event.timestamp)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                  <XCircle className="h-5 w-5 text-rose-600" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Cancel Order</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelError(null);
                }}
                aria-label="Close modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to cancel order{' '}
              <strong className="text-slate-900 font-mono">{order.trackingNumber}</strong>? This
              action cannot be undone.
            </p>

            {cancelError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {cancelError}
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cancellation Reason (optional)
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              placeholder="Enter reason for cancellation…"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 resize-none transition-all"
            />

            <div className="flex gap-3 mt-5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelError(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => cancelMutation.mutate()}
                disabled={cancelMutation.isPending}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {cancelMutation.isPending ? 'Cancelling…' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
