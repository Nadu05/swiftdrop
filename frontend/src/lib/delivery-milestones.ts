/**
 * Delivery progress steps shared by the customer tracking page, the booking
 * Delivery Details page and the public (home page) tracking view.
 *
 * Steps: Created → Courier Assigned → Picked Up → In Transit → Out for Delivery → Delivered.
 * When the order's status is DELIVERY_FAILED the final step becomes "Delivery Failed".
 */

export interface DeliveryMilestone {
  label: string;
  desc: string;
  sub: string;
}

export const DELIVERY_MILESTONES: readonly DeliveryMilestone[] = [
  { label: 'Order Created', desc: 'Booking confirmed in system', sub: 'Order details verified & dispatch assigned' },
  { label: 'Courier Assigned', desc: 'Courier assigned for pickup', sub: 'A courier will collect your parcel soon' },
  { label: 'Picked Up', desc: 'Courier collected parcel', sub: 'Securely packaged and barcoded' },
  { label: 'In Transit', desc: 'Moving through logistics network', sub: 'En route between regional dispatch hubs' },
  { label: 'Out for Delivery', desc: 'Courier en route to recipient', sub: 'Estimated arrival window active' },
  { label: 'Delivered', desc: 'Successfully handed over', sub: 'Delivery completed & confirmed' },
];

export const DELIVERY_FAILED_MILESTONE: DeliveryMilestone = {
  label: 'Delivery Failed',
  desc: 'Delivery attempt was unsuccessful. Arrange next attempt',
  sub: 'Our team will arrange the next delivery attempt',
};

/** Index of the final step (Delivered, or Delivery Failed for failed orders). */
export const FINAL_STEP_INDEX = DELIVERY_MILESTONES.length - 1;

const normalizeStatus = (status?: string) => (status || '').toUpperCase().replace(/\s+/g, '_');

export const isDeliveryFailedStatus = (status?: string) => normalizeStatus(status) === 'DELIVERY_FAILED';

/** The steps to show for an order: a failed delivery replaces "Delivered" with "Delivery Failed". */
export function milestonesForStatus(status?: string): readonly DeliveryMilestone[] {
  if (!isDeliveryFailedStatus(status)) return DELIVERY_MILESTONES;
  return [...DELIVERY_MILESTONES.slice(0, FINAL_STEP_INDEX), DELIVERY_FAILED_MILESTONE];
}

/**
 * Which step a status belongs to.
 * `orderStatus` is the order's current status: a DELIVERY_FAILED event lands on the final
 * "Delivery Failed" step only while the order itself is failed; after a re-attempt it stays
 * with "Out for Delivery". Omit it when resolving the order's own status.
 */
export function resolveMilestoneStageIndex(status?: string, orderStatus?: string): number {
  switch (normalizeStatus(status)) {
    case 'PICKUP_ASSIGNED':
      return 1;
    case 'PICKED_UP':
    case 'AT_ORIGIN_BRANCH':
      return 2;
    case 'IN_TRANSIT':
    case 'AT_DESTINATION_BRANCH':
      return 3;
    case 'DELIVERY_FAILED':
      return isDeliveryFailedStatus(orderStatus ?? status) ? FINAL_STEP_INDEX : 4;
    case 'OUT_FOR_DELIVERY':
    case 'PENDING_DISPATCHER_DECISION':
      return 4;
    case 'DELIVERED':
      return FINAL_STEP_INDEX;
    default:
      return 0;
  }
}

/**
 * When a completed step happened: its own latest event's time, otherwise the time of the next
 * recorded step up to the current one (the parcel had passed this step by then), otherwise `fallback`
 * (e.g. the order's last update). Same rule as the customer tracking page's progress steps.
 */
export function completedStepTime<T extends { timestamp?: string }>(
  stepIndex: number,
  currentIndex: number,
  stageEvents: Map<number, T>,
  fallback?: string
): string | undefined {
  for (let j = stepIndex; j <= currentIndex; j += 1) {
    const ts = stageEvents.get(j)?.timestamp;
    if (ts) return ts;
  }
  return fallback;
}

/** Latest recorded tracking event for each step, so a timeline can show when it happened. */
export function latestEventPerStage<T extends { status?: string; timestamp?: string }>(
  events: readonly T[] | undefined,
  orderStatus?: string
): Map<number, T> {
  const byStage = new Map<number, T>();
  (events || []).forEach((ev) => {
    if (!ev.timestamp) return;
    const stage = resolveMilestoneStageIndex(ev.status, orderStatus);
    const current = byStage.get(stage);
    if (!current || new Date(ev.timestamp) > new Date(current.timestamp as string)) byStage.set(stage, ev);
  });
  return byStage;
}
