'use client';

import { Suspense, useState, useEffect, type FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Package,
  PackageCheck,
  PackageOpen,
  PackageX,
  Copy,
  Phone,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getCustomerOrders, getPublicTracking, OrderApiError } from '@/api/services/orders.api';
import type { PublicTrackingEvent } from '@/types/order.types';
import { useBookingStore } from '@/store/booking.store';
import { useAuthStore } from '@/store/auth.store';
import { useCurrentUser } from '@/hooks/api/use-auth';
import { isDeliveryFailedStatus, resolveMilestoneStageIndex } from '@/lib/delivery-milestones';
import PublicTrackingView from '@/components/tracking/PublicTrackingView';

const trackingSearchSchema = z.object({
  trackingNumber: z
    .string()
    .trim()
    .min(3, 'Please enter a valid tracking number (e.g. SD-10518)'),
});

type TrackingSearchForm = z.infer<typeof trackingSearchSchema>;

/** Same shape the Order Service accepts for a tracking number (case-insensitive). */
const TRACKING_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{5,29}$/i;

const PROGRESS_STEPS: { label: string; icon: LucideIcon; tone: string }[] = [
  { label: 'Created', icon: PackageCheck, tone: 'teal' },
  { label: 'Courier Assigned', icon: UserCheck, tone: 'indigo' },
  { label: 'Picked Up', icon: Package, tone: 'blue' },
  { label: 'In Transit', icon: Truck, tone: 'orange' },
  { label: 'Out for Delivery', icon: MapPin, tone: 'violet' },
  { label: 'Delivered', icon: PackageOpen, tone: 'green' },
];

/** Replaces "Delivered" as the final step when the parcel's delivery failed. */
const DELIVERY_FAILED_STEP = { label: 'Delivery Failed', icon: PackageX, tone: 'red' };

/**
 * Which of the six progress steps a lifecycle status belongs to (shared with the Delivery Details page).
 * `orderStatus` is the parcel's current status, used to place DELIVERY_FAILED events.
 */
function progressStepIndex(status?: string, orderStatus?: string): number {
  return resolveMilestoneStageIndex(status, orderStatus);
}

/** Headline and sentence shown at the top of the result for each status. */
function trackingHero(status: string): { title: string; sub: string } {
  switch (status) {
    case 'PICKED_UP':
    case 'AT_ORIGIN_BRANCH':
      return { title: 'Parcel picked up', sub: 'Your parcel has been collected and is at the origin branch.' };
    case 'IN_TRANSIT':
    case 'AT_DESTINATION_BRANCH':
      return { title: 'Your parcel is on the way', sub: 'Your parcel is moving through the SwiftDrop network to the destination branch.' };
    case 'OUT_FOR_DELIVERY':
      return { title: 'Your parcel is out for delivery', sub: 'A courier is bringing your parcel to the recipient.' };
    case 'DELIVERY_FAILED':
    case 'PENDING_DISPATCHER_DECISION':
      return { title: 'We could not deliver your parcel', sub: 'Delivery attempt was unsuccessful. Arrange next attempt.' };
    case 'DELIVERED':
      return { title: 'Your parcel has been delivered', sub: 'The parcel was handed over to the recipient.' };
    case 'CANCELLED':
      return { title: 'This booking was cancelled', sub: 'This parcel will not be delivered.' };
    default:
      return { title: 'Booking received & confirmed', sub: 'Your booking is being prepared for courier assignment.' };
  }
}

/** e.g. "9:11 PM, Nov 14, 2026" */
const formatStamp = (ts?: string) => {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return `${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}, ${d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
};

const initials = (name?: string) =>
  (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '—';

/** Latest recorded event for each progress step. */
function latestEventPerStep(events?: PublicTrackingEvent[], orderStatus?: string) {
  const byStep = new Map<number, PublicTrackingEvent>();
  (events || []).forEach((ev) => {
    if (!ev.timestamp) return;
    const step = progressStepIndex(ev.status, orderStatus);
    const current = byStep.get(step);
    if (!current || new Date(ev.timestamp) > new Date(current.timestamp as string)) byStep.set(step, ev);
  });
  return byStep;
}

function DeliveryTrackingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialNumber = (searchParams.get('number') || searchParams.get('trackingNumber') || '').trim();

  const [currentTrackingNumber, setCurrentTrackingNumber] = useState<string>(initialNumber);
  const [copied, setCopied] = useState<boolean>(false);
  const [showEntry, setShowEntry] = useState<boolean>(false);
  const [entryValue, setEntryValue] = useState<string>('');
  const entryTrimmed = entryValue.trim();
  const entryValid = TRACKING_NUMBER_PATTERN.test(entryTrimmed);
  const { addRecentTrackingSearch } = useBookingStore();

  const {
    setValue,
    formState: { errors },
  } = useForm<TrackingSearchForm>({
    resolver: zodResolver(trackingSearchSchema),
    defaultValues: {
      trackingNumber: initialNumber,
    },
  });

  useEffect(() => {
    if (initialNumber) {
      setValue('trackingNumber', initialNumber);
      setCurrentTrackingNumber(initialNumber);
    }
  }, [initialNumber, setValue]);

  const {
    data: trackingData,
    isFetching,
    error: errorRaw,
    refetch,
  } = useQuery({
    queryKey: ['public-tracking', currentTrackingNumber],
    queryFn: async () => {
      const res = await getPublicTracking(currentTrackingNumber);
      addRecentTrackingSearch(res.trackingNumber);
      return res;
    },
    enabled: Boolean(currentTrackingNumber),
    retry: false,
    // Refresh the shown parcel every 10 seconds until it is delivered;
    // numbers that were never found are not polled.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || status.toUpperCase() === 'DELIVERED') return false;
      return 10_000;
    },
  });

  // Background refreshes keep the current result on screen: the loader and error
  // panel only show while there is no result yet for this tracking number.
  const isLoading = isFetching && !trackingData;
  const errorObj = trackingData ? null : (errorRaw as OrderApiError | null);
  const error = errorObj?.message || null;

  const onSearchSubmit = (values: TrackingSearchForm) => {
    const clean = values.trackingNumber.trim().toUpperCase();
    setCurrentTrackingNumber(clean);
    router.replace(`/tracking?trackingNumber=${encodeURIComponent(clean)}`);
  };

  const handleEntrySubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!entryValid) return;
    const clean = entryTrimmed.toUpperCase();
    setValue('trackingNumber', clean);
    onSearchSubmit({ trackingNumber: clean });
  };

  const handleCopy = () => {
    if (trackingData?.trackingNumber) {
      navigator.clipboard.writeText(trackingData.trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // The signed-in customer's own booking adds sender, recipient, courier and total to the public data.
  const { data: myOrders } = useQuery({
    queryKey: ['customer-orders'],
    queryFn: () => getCustomerOrders(),
    enabled: Boolean(trackingData),
    retry: false,
  });
  const myOrder = trackingData
    ? myOrders?.find((o) => o.trackingNumber?.toUpperCase() === trackingData.trackingNumber?.toUpperCase())
    : undefined;

  const statusCode = (trackingData?.status || '').toUpperCase();
  const statusLabel = trackingData?.statusLabel || trackingData?.status || 'In Progress';
  const isCancelled = statusCode === 'CANCELLED';
  const isDelivered = statusCode === 'DELIVERED';
  const isFailed = isDeliveryFailedStatus(statusCode);
  const progressSteps = isFailed ? [...PROGRESS_STEPS.slice(0, -1), DELIVERY_FAILED_STEP] : PROGRESS_STEPS;
  const hero = trackingHero(statusCode);
  const currentStep = progressStepIndex(statusCode);
  const stepEvents = latestEventPerStep(trackingData?.events, statusCode);

  // Visitors who are not signed in (e.g. coming from the home page) get the public view:
  // the delivery summary card on top and the Delivery Milestones below it.
  // The session check runs here too, since visitors get no sidebar (which normally runs it).
  useCurrentUser();
  const user = useAuthStore((s) => s.user);
  const authReady = useAuthStore((s) => s.isInitialized);
  const isPublicView = authReady && !user;
  const lastEvent = trackingData?.events?.length ? trackingData.events[trackingData.events.length - 1] : undefined;
  const lastUpdated = lastEvent?.timestamp || trackingData?.updatedAt || myOrder?.updatedAt || myOrder?.createdAt;
  // A reached step with no event of its own (e.g. pickup not recorded) takes the time of the next recorded step.
  const reachedStepTime = (idx: number) => {
    for (let j = idx; j <= currentStep; j += 1) {
      const ts = stepEvents.get(j)?.timestamp;
      if (ts) return ts;
    }
    return lastUpdated;
  };
  const assignedBranch = trackingData?.branch || myOrder?.originBranchName || '—';
  const parcelLine = myOrder
    ? [myOrder.parcelSize && `${myOrder.parcelSize} parcel`, myOrder.weightKg && `${myOrder.weightKg} kg`]
        .filter(Boolean)
        .join(' · ')
    : '';
  const orderTotal =
    myOrder && myOrder.deliveryFee !== undefined && myOrder.deliveryFee !== null
      ? `${myOrder.currency || 'LKR'} ${Number(myOrder.deliveryFee).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : null;

  return (
    <div className="sd-fullpage-root">
      {/* ---------------- MAIN TRACKING CANVAS ---------------- */}
      <main className="sd-fullpage-body">
        <div className="sd-content-wrapper">
          {errors.trackingNumber && (
            <div className="sd-error-card" style={{ marginBottom: '1rem', padding: '1rem' }}>
              <div className="sd-error-sub" style={{ margin: 0 }}>{errors.trackingNumber.message}</div>
            </div>
          )}

          {/* PAGE HEADING (hidden once a parcel's details are shown) */}
          {!(!isLoading && !error && trackingData) && (
            <div className="cust-track-heading">
              <h2 className="cust-track-heading__title">Delivery Tracking</h2>
              <p className="cust-track-heading__sub">Follow your parcel from pickup to your doorstep in real time.</p>
            </div>
          )}

          {/* EMPTY PROMPT WHEN NO TRACKING NUMBER SPECIFIED */}
          {!currentTrackingNumber && !isLoading && (
            <div className="cust-track-entry">
              <div className="cust-state-box" role="status">
              <div className="cust-state-box__icon">
                <Truck size={22} />
              </div>
              <h3 className="cust-state-box__title">Track your delivery</h3>
              <p className="cust-state-box__desc">
                Enter the tracking number from your booking to see the live status of your delivery.
              </p>
              {!showEntry ? (
                <div className="cust-state-box__actions">
                  <button type="button" className="cust-state-box__btn" onClick={() => setShowEntry(true)}>
                    Enter your tracking number
                  </button>
                </div>
              ) : (
                <form className="cust-track-entry__form" onSubmit={handleEntrySubmit} noValidate>
                  <div className="cust-track-entry__row">
                    <input
                      type="text"
                      autoFocus
                      value={entryValue}
                      onChange={(e) => setEntryValue(e.target.value)}
                      placeholder="e.g. SD-261114-4TLZHCQF"
                      className={`cust-track-entry__input ${entryTrimmed && !entryValid ? 'invalid' : ''}`}
                      aria-label="Tracking number"
                      aria-invalid={entryTrimmed !== '' && !entryValid}
                    />
                    <button type="submit" className="cust-state-box__btn cust-track-entry__submit" disabled={!entryValid}>
                      Track
                    </button>
                  </div>
                  {entryTrimmed && !entryValid && (
                    <span className="cust-track-entry__hint">
                      Use 6–30 letters, numbers or dashes, like SD-261114-4TLZHCQF.
                    </span>
                  )}
                </form>
              )}
              </div>
            </div>
          )}

          {/* LOADING STATE */}
          {isLoading && (
            <div className="sd-loading-card">
              <Loader2 size={32} color="#2563eb" className="animate-spin" />
              <div className="sd-loading-title">Looking up parcel {currentTrackingNumber}...</div>
              <p className="sd-loading-sub">Querying SwiftDrop Order Service public tracking endpoint</p>
            </div>
          )}

          {/* ERROR STATE (404 Tracking Not Found or Service Error) */}
          {!isLoading && error && (
            <div className="sd-error-card">
              <AlertCircle size={28} color="#dc2626" />
              <div className="sd-error-title">
                {errorObj?.status === 404 ? 'Tracking Record Not Found' : 'Tracking Lookup Failed'}
              </div>
              <p className="sd-error-sub">{error}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="sd-retry-btn"
              >
                Retry Lookup
              </button>
            </div>
          )}

          {/* ---------------- TRACKING RESULT ---------------- */}
          {!isLoading && !error && trackingData && (
            <div className="tk-result">
              <div className="tk-hero">
                <h2 className="tk-hero__title">{hero.title}</h2>
                <p className="tk-hero__sub">{hero.sub}</p>
              </div>

              {isPublicView ? (
                <PublicTrackingView data={trackingData} />
              ) : (
              <>
              {/* Assigned courier (same card as the delivery details page) */}
              {myOrder?.courierName ? (
                <div className="tk-courier">
                  <span className="tk-courier__avatar">{initials(myOrder.courierName)}</span>
                  <div className="tk-courier__info">
                    <div className="tk-courier__name">
                      {myOrder.courierName}
                      <span className="tk-courier__verified">
                        <CheckCircle2 size={11} /> Verified Courier
                      </span>
                    </div>
                    <div className="tk-courier__meta">
                      {[myOrder.courierPhone, myOrder.courierVehicle].filter(Boolean).join(' · ') || 'SwiftDrop courier'}
                    </div>
                  </div>
                  {myOrder.courierPhone && (
                    <a href={`tel:${myOrder.courierPhone}`} className="tk-courier__call">
                      <Phone size={12} /> Call
                    </a>
                  )}
                </div>
              ) : (
                !isCancelled &&
                !isDelivered && (
                  <div className="tk-courier">
                    <span className="tk-courier__avatar tk-courier__avatar--empty">
                      <UserCheck size={15} />
                    </span>
                    <div className="tk-courier__info">
                      <div className="tk-courier__name">Courier not assigned yet</div>
                      <div className="tk-courier__meta">We will show your courier here once one is assigned.</div>
                    </div>
                  </div>
                )
              )}

              {/* Delivery progress */}
              <div className="tk-card">
                <h3 className="tk-card__title">Delivery progress</h3>
                <div className="tk-facts">
                  <div>
                    <div className="tk-fact__label">Current Status</div>
                    <div className="tk-fact__value">{statusLabel}</div>
                  </div>
                  <div>
                    <div className="tk-fact__label">Last Updated</div>
                    <div className="tk-fact__value">{formatStamp(lastUpdated)}</div>
                  </div>
                  <div>
                    <div className="tk-fact__label">Assigned Branch</div>
                    <div className="tk-fact__value">{assignedBranch}</div>
                  </div>
                  <div>
                    <div className="tk-fact__label">Assigned Courier</div>
                    <div className="tk-fact__value">{myOrder?.courierName || 'Not assigned yet'}</div>
                  </div>
                </div>

                <ol className="tk-steps">
                  {progressSteps.map((step, idx) => {
                    const reached = !isCancelled && idx <= currentStep;
                    const nextReached = !isCancelled && idx < currentStep;
                    const failedStep = isFailed && idx === currentStep;
                    const Icon = step.icon;
                    const stepTime = reachedStepTime(idx);
                    return (
                      <li
                        key={step.label}
                        className={`tk-step tk-step--${step.tone}${reached ? ' tk-step--done' : ''}${nextReached ? ' tk-step--line-done' : ''}${failedStep ? ' tk-step--failed' : ''}`}
                      >
                        <span className="tk-step__icon">
                          <Icon size={15} />
                        </span>
                        <span className="tk-step__marker">
                          {failedStep ? (
                            <X size={11} strokeWidth={3} />
                          ) : reached ? (
                            <Check size={11} strokeWidth={3} />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span className="tk-step__label">{step.label}</span>
                        <span className="tk-step__time">
                          {reached ? formatStamp(stepTime) : 'Pending'}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Shipment specifications */}
              <div className="tk-card">
                <h3 className="tk-card__title">Shipment Specifications</h3>
                <div className="tk-specs">
                  <div className="tk-col">
                    <div className="tk-col__title">Sender</div>
                    {myOrder?.pickupContactName && <div className="tk-col__name">{myOrder.pickupContactName}</div>}
                    <div className="tk-col__line">
                      {myOrder?.pickupAddress || trackingData.origin || trackingData.branch || '—'}
                    </div>
                    {myOrder?.pickupContactPhone && <div className="tk-col__line">{myOrder.pickupContactPhone}</div>}
                    {myOrder?.pickupContactEmail && <div className="tk-col__line">{myOrder.pickupContactEmail}</div>}
                  </div>

                  <div className="tk-col">
                    <div className="tk-col__title">Recipient</div>
                    {myOrder?.dropoffContactName && <div className="tk-col__name">{myOrder.dropoffContactName}</div>}
                    <div className="tk-col__line">
                      {myOrder?.dropoffAddress || trackingData.destination || trackingData.destinationBranch || '—'}
                    </div>
                    {myOrder?.dropoffContactPhone && <div className="tk-col__line">{myOrder.dropoffContactPhone}</div>}
                    {myOrder?.dropoffContactEmail && <div className="tk-col__line">{myOrder.dropoffContactEmail}</div>}
                  </div>

                  <div className="tk-col">
                    <div className="tk-col__title">Order Info</div>
                    <div className="tk-col__line">
                      <strong>Description:</strong> {myOrder?.parcelDescription || 'Parcel'}
                    </div>
                    <div className="tk-col__line">
                      <strong>Parcel size:</strong> {parcelLine || trackingData.parcelCategory || '—'}
                    </div>
                    <div className="tk-col__line">
                      <strong>Tracking number:</strong> {trackingData.trackingNumber}
                      <button type="button" onClick={handleCopy} className="tk-copy" title="Copy tracking number">
                        {copied ? <Check size={11} color="#16a34a" /> : <Copy size={11} />}
                      </button>
                    </div>
                    {trackingData.distanceKm !== undefined && trackingData.distanceKm !== null && (
                      <div className="tk-col__line">
                        <strong>Route distance:</strong> {Number(trackingData.distanceKm).toFixed(2)} km
                      </div>
                    )}
                    {orderTotal && (
                      <div className="tk-col__pay">
                        <span>{myOrder?.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Prepaid'}</span>
                        <span className="tk-col__amount">{orderTotal}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ---------------- STYLES (FITS SCREEN PROPERLY ON DESKTOP & MOBILE) ---------------- */}
      <style jsx global>{`
        .sd-fullpage-root {
          width: 100%;
          min-height: 100vh;
          background: #f4f7fb;
          display: flex;
          flex-direction: column;
        }

        /* Top Header Bar */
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
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1.25rem;
          max-width: 1280px;
          margin: 0 auto;
        }

        .sd-header-title {
          font-size: 1.35rem;
          font-weight: 700;
          color: #ffffff;
          letter-spacing: -0.01em;
          margin: 0;
          line-height: 1.2;
        }

        .sd-header-sub {
          font-size: 0.78rem;
          color: #8fa3bf;
          margin-top: 3px;
          font-weight: 500;
        }

        /* Main Body Canvas */
        .sd-fullpage-body {
          flex: 1;
          padding: 2rem 2.5rem 4rem 2.5rem;
          background: #f4f7fb;
          width: 100%;
        }

        .sd-content-wrapper {
          max-width: 1280px;
          margin: 0 auto;
          width: 100%;
        }

        /* Tracking result (Head Office font and type scale) */
        .tk-result {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1a263b;
        }
        .tk-result button {
          font-family: inherit;
        }

        .tk-hero {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 0.45rem;
        }
        .tk-hero__title {
          margin: 0;
          font-size: 1.6rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
        }
        .tk-hero__sub {
          margin: 0;
          font-size: 0.875rem;
          color: #64748b;
        }

        .tk-courier {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.8rem 0.9rem;
          border: 1px solid #e0e5ed;
          border-radius: 10px;
          background: #ffffff;
        }
        .tk-courier__avatar {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #2963f0;
          color: #ffffff;
          font-size: 0.72rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tk-courier__avatar--empty {
          background: #e2e8f0;
          color: #64748b;
        }
        .tk-courier__info {
          flex: 1;
          min-width: 0;
        }
        .tk-courier__name {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.45rem;
          font-size: 0.8125rem;
          font-weight: 700;
          color: #1a263b;
        }
        .tk-courier__verified {
          display: inline-flex;
          align-items: center;
          gap: 0.2rem;
          font-size: 0.66rem;
          font-weight: 600;
          color: #16a34a;
        }
        .tk-courier__meta {
          margin-top: 0.15rem;
          font-size: 0.72rem;
          color: #64748b;
        }
        .tk-courier__call {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.3rem 0.65rem;
          border-radius: 7px;
          border: 1px solid #c7d7fe;
          background: #ffffff;
          color: #2963f0;
          font-size: 0.72rem;
          font-weight: 600;
          text-decoration: none;
        }
        .tk-courier__call:hover {
          background: #eff4ff;
        }

        .tk-card {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          padding: 1.35rem 1.25rem 1.4rem;
        }
        .tk-card__title {
          margin: 0 0 1.1rem;
          font-size: 1.05rem;
          font-weight: 700;
          color: #1a263b;
        }

        .tk-facts {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1rem;
          padding-bottom: 1.1rem;
          border-bottom: 1px solid #e5e9f0;
        }
        .tk-fact__label {
          font-size: 0.75rem;
          color: #64748b;
        }
        .tk-fact__value {
          margin-top: 0.3rem;
          font-size: 0.875rem;
          font-weight: 700;
          color: #1a263b;
        }

        /* Horizontal progress stepper */
        .tk-steps {
          list-style: none;
          margin: 0;
          padding: 1.15rem 0 0;
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }
        .tk-step {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 0.55rem;
        }
        .tk-step:not(:last-child)::after {
          content: '';
          position: absolute;
          top: 48px;
          left: 50%;
          width: 100%;
          height: 2px;
          background: #e2e8f0;
          z-index: 0;
        }
        .tk-step--line-done:not(:last-child)::after {
          background: #2963f0;
        }
        .tk-step__icon {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          background: #f1f5f9;
          color: #94a3b8;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tk-step__marker {
          position: relative;
          z-index: 1;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          box-sizing: border-box;
          background: #ffffff;
          border: 1.5px solid #cbd5e1;
          color: #64748b;
          font-size: 0.65rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tk-step--done .tk-step__marker {
          background: #2963f0;
          border-color: #2963f0;
          color: #ffffff;
        }
        .tk-step__label {
          padding: 0.15rem 0.5rem;
          border-radius: 4px;
          background: #f1f5f9;
          color: #64748b;
          font-size: 0.68rem;
          font-weight: 600;
        }
        /* Step badge colours (icon tile matches its badge) */
        .tk-step--done.tk-step--teal .tk-step__label,
        .tk-step--done.tk-step--teal .tk-step__icon {
          background: #d5f5ec;
          color: #0f9f7a;
        }
        .tk-step--done.tk-step--indigo .tk-step__label,
        .tk-step--done.tk-step--indigo .tk-step__icon {
          background: #e0e7ff;
          color: #4f46e5;
        }
        .tk-step--done.tk-step--blue .tk-step__label,
        .tk-step--done.tk-step--blue .tk-step__icon {
          background: #dbeafe;
          color: #2563eb;
        }
        .tk-step--done.tk-step--orange .tk-step__label,
        .tk-step--done.tk-step--orange .tk-step__icon {
          background: #fde7d3;
          color: #e5730f;
        }
        .tk-step--done.tk-step--violet .tk-step__label,
        .tk-step--done.tk-step--violet .tk-step__icon {
          background: #ede9fe;
          color: #7c3aed;
        }
        .tk-step--done.tk-step--green .tk-step__label,
        .tk-step--done.tk-step--green .tk-step__icon {
          background: #dcfce7;
          color: #16a34a;
        }
        /* Delivery failed (replaces "Delivered" for failed parcels) */
        .tk-step--done.tk-step--red .tk-step__label,
        .tk-step--done.tk-step--red .tk-step__icon {
          background: #fee2e2;
          color: #dc2626;
        }
        .tk-step--failed .tk-step__marker {
          background: #dc2626;
          border-color: #dc2626;
          color: #ffffff;
        }
        .tk-step__time {
          font-size: 0.7rem;
          color: #64748b;
        }

        /* Shipment specifications: Sender | Recipient | Order Info */
        .tk-specs {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          margin: 0 -1.25rem -1.4rem;
          border-top: 1px solid #e5e9f0;
        }
        .tk-col {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          padding: 1.15rem 1.25rem 1.35rem;
          min-width: 0;
        }
        .tk-col + .tk-col {
          border-left: 1px solid #e5e9f0;
        }
        .tk-col__title {
          margin-bottom: 0.6rem;
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #1a263b;
        }
        .tk-col__name {
          font-size: 0.8125rem;
          font-weight: 700;
          color: #1a263b;
        }
        .tk-col__line {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.3rem;
          font-size: 0.8125rem;
          color: #334155;
          overflow-wrap: anywhere;
        }
        .tk-col__line strong {
          font-weight: 700;
          color: #1a263b;
        }
        .tk-col__pay {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 1rem;
          margin-top: 0.3rem;
          font-size: 0.8125rem;
          color: #334155;
        }
        .tk-col__amount {
          font-size: 0.95rem;
          font-weight: 700;
          color: #2963f0;
        }
        .tk-copy {
          display: inline-flex;
          align-items: center;
          padding: 0.2rem 0.3rem;
          border-radius: 4px;
          border: 1px solid #e2e8f0;
          background: #f1f5f9;
          color: #64748b;
          cursor: pointer;
        }
        .tk-copy:hover {
          background: #e2e8f0;
        }

        /* Loading & Error */
        .sd-loading-card, .sd-error-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 3rem 1.5rem;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
        }

        .sd-loading-title, .sd-error-title {
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
        }

        .sd-loading-sub, .sd-error-sub {
          font-size: 0.85rem;
          color: #64748b;
          margin: 0;
        }

        .sd-retry-btn {
          margin-top: 0.5rem;
          background: #2563eb;
          color: #ffffff;
          border: none;
          padding: 0.5rem 1.15rem;
          border-radius: 8px;
          font-size: 0.825rem;
          font-weight: 600;
          cursor: pointer;
        }

        /* Page heading + "Track your delivery" entry card (same fonts as My Bookings) */
        .cust-track-heading,
        .cust-track-entry {
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .cust-track-heading {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          margin-bottom: 1.5rem;
        }

        .cust-track-heading__title {
          font-size: 1.75rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.2;
          color: #1a263b;
          margin: 0;
        }

        .cust-track-heading__sub {
          font-size: 0.875rem;
          font-weight: 400;
          color: #64748b;
          margin: 0;
        }

        /* White card wrapping the Head Office style dashed state box (.cust-state-box in customer-shell.css) */
        .cust-track-entry {
          background: #ffffff;
          border: 1px solid #e0e5ed;
          border-radius: 12px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          padding: 1.5rem;
        }

        .cust-state-box__btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .cust-track-entry__submit {
          flex-shrink: 0;
        }

        .cust-track-entry__form {
          width: 100%;
          max-width: 440px;
          margin-top: 0.5rem;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }

        .cust-track-entry__row {
          display: flex;
          gap: 0.5rem;
        }

        .cust-track-entry__input {
          flex: 1;
          min-width: 0;
          font-family: inherit;
          padding: 0.55rem 0.85rem;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 0.8125rem;
          color: #1a263b;
          background: #ffffff;
          outline: none;
        }

        .cust-track-entry__input:focus {
          border-color: #2963f0;
          box-shadow: 0 0 0 3px rgba(41, 99, 240, 0.12);
        }

        .cust-track-entry__input.invalid {
          border-color: #dc2626;
        }

        .cust-track-entry__hint {
          font-size: 0.75rem;
          color: #dc2626;
          text-align: left;
        }

        /* Responsive Breakpoints */
        @media (max-width: 992px) {
          .tk-specs {
            grid-template-columns: 1fr;
          }

          .tk-col + .tk-col {
            border-left: none;
            border-top: 1px solid #e5e9f0;
          }

          .tk-facts {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .sd-fullpage-header {
            padding: 1.25rem 1.5rem;
          }

          .sd-fullpage-body {
            padding: 1.5rem 1.5rem 3rem 1.5rem;
          }
        }

        @media (max-width: 640px) {

          .tk-facts {
            grid-template-columns: 1fr;
          }

          .tk-steps {
            grid-template-columns: 1fr;
            gap: 0.9rem;
          }

          .tk-step {
            flex-direction: row;
            text-align: left;
          }

          .tk-step:not(:last-child)::after {
            display: none;
          }

          .sd-fullpage-header {
            padding: 1rem 1.25rem;
          }

          .sd-fullpage-body {
            padding: 1.25rem 1rem 3rem 1rem;
          }
        }
      `}</style>
    </div>
  );
}

export default function DeliveryTrackingPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4f7fb' }}>
          <Loader2 className="animate-spin text-primary" size={32} />
        </div>
      }
    >
      <DeliveryTrackingContent />
    </Suspense>
  );
}
