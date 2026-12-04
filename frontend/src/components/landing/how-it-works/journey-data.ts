/**
 * Content for the homepage "How It Works" journey.
 *
 * The copy mirrors the confirmed SwiftDrop workflow
 * (agents/SwiftDrop_Business_Process.md §5–6). It is illustrative only:
 * no branch names, addresses, people, times or tracking numbers are shown.
 */

export type JourneyStatus =
  | 'Created'
  | 'Picked Up'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered';

export interface JourneyStage {
  id: string;
  number: string;
  status: JourneyStatus;
  title: string;
  summary: string;
  points: readonly string[];
  note?: string;
}

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    id: 'created',
    number: '01',
    status: 'Created',
    title: 'Create a delivery',
    summary: 'Book online by telling us where the parcel starts and where it needs to go.',
    points: [
      'Enter the pickup address and the recipient’s details.',
      'Add the parcel information, including its weight.',
      'The details and the supported delivery area are validated.',
      'The charge is calculated from configured pricing rules — review the estimate and confirm.',
      'A delivery record and a unique tracking number are generated.',
    ],
  },
  {
    id: 'picked-up',
    number: '02',
    status: 'Picked Up',
    title: 'Courier pickup',
    summary: 'An eligible courier is assigned and collects the parcel from the sender.',
    points: [
      'A dispatcher assigns an eligible courier to the delivery.',
      'The courier receives the assignment and travels to the pickup address.',
      'The parcel is collected from the sender.',
    ],
    note: 'Prefer to hand it in yourself? Choose branch drop-off when booking.',
  },
  {
    id: 'in-transit',
    number: '03',
    status: 'In Transit',
    title: 'Parcel in transit',
    summary: 'The parcel moves through the logistics operations its route requires.',
    points: [
      'Where applicable, the parcel is handed over to the relevant branch.',
      'Inter-branch transport takes place only when the delivery route requires it.',
      'Each status change is recorded in the parcel’s delivery history.',
    ],
  },
  {
    id: 'out-for-delivery',
    number: '04',
    status: 'Out for Delivery',
    title: 'Out for delivery',
    summary: 'The parcel reaches the delivery operation serving the recipient.',
    points: [
      'A courier carries out the final delivery attempt.',
      'The courier travels to the recipient’s address with the parcel.',
    ],
  },
  {
    id: 'delivered',
    number: '05',
    status: 'Delivered',
    title: 'Delivered',
    summary: 'The courier hands the parcel to the recipient at the doorstep.',
    points: [
      'The delivery status is updated to Delivered.',
      'The full delivery history is kept on record.',
      'Proof of delivery is recorded where supported.',
    ],
  },
] as const;

export const FAILED_OUTCOME = {
  status: 'Delivery Failed',
  title: 'If a delivery attempt is unsuccessful',
  body:
    'A failed attempt is never shown as delivered. The courier records the reason and the attempt time, and the parcel stays in the custody of the courier or branch.',
  points: [
    'A dispatcher reviews the failure and decides the next step.',
    'Another attempt is scheduled, or a return to sender is initiated according to policy.',
    'Up to three delivery attempts are made before the dispatcher decides on further action.',
  ],
} as const;
