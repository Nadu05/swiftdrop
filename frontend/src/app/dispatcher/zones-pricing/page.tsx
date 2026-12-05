import { redirect } from 'next/navigation';

/**
 * Branch Coverage Zones & Pricing configuration is owned by Head Office Administration /
 * Organization Service (/organization/branches). Redirects legacy Dispatcher route away
 * from deprecated in-memory mock data.
 */
export default function DispatcherZonesPricingRedirectPage() {
  redirect('/organization/branches');
}
