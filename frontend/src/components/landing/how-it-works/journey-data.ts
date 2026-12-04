/**
 * Content for the homepage "How It Works" journey.
 *
 * Mirrors the five principal SwiftDrop delivery statuses
 * (agents/SwiftDrop_Business_Process.md §5). Illustrative only.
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
}

export const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    id: 'created',
    number: '01',
    status: 'Created',
    title: 'Create a delivery',
    summary:
      'Enter pickup, recipient, and parcel weight details. SwiftDrop validates the delivery area, calculates the charge, and generates your tracking number.',
  },
  {
    id: 'picked-up',
    number: '02',
    status: 'Picked Up',
    title: 'Courier pickup',
    summary:
      'An assigned courier collects the parcel from the sender, or you can drop it off at a branch.',
  },
  {
    id: 'in-transit',
    number: '03',
    status: 'In Transit',
    title: 'Parcel in transit',
    summary:
      'The parcel moves through the relevant branch operations—with inter-branch transport when the route requires it—while status history updates.',
  },
  {
    id: 'out-for-delivery',
    number: '04',
    status: 'Out for Delivery',
    title: 'Out for delivery',
    summary:
      'The parcel reaches the destination operation and a courier heads to the recipient’s address for final delivery.',
  },
  {
    id: 'delivered',
    number: '05',
    status: 'Delivered',
    title: 'Delivered',
    summary:
      'The courier hands the parcel to the recipient, updates the delivery status and history, and records proof of delivery where supported.',
  },
] as const;
