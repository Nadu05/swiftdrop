import { redirect } from 'next/navigation';

/**
 * Branch Coverage Zones & Pricing configuration is owned by Head Office Administration /
 * Organization Service (/organization/branches).
 */
export default function DeliveryZonesRedirectPage() {
  redirect('/organization/branches');
}
