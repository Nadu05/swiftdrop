import { cookies } from 'next/headers';
import CustomerShell from '@/components/CustomerShell';
import '@/app/customer/customer-shell.css';

/** Session cookies set by the Identity Service (the same ones src/middleware.ts checks). */
const SESSION_COOKIES = ['sd_access_token', 'sd_refresh_token', 'sd_auth_hint'];

/**
 * Signed-in customers get the full Customer Portal shell (sidebar, top bar, assistant).
 * Visitors without a session (the home page "Track" box) see only the tracking content.
 */
export default async function TrackingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const hasSession = SESSION_COOKIES.some((name) => cookieStore.has(name));

  if (!hasSession) {
    return <>{children}</>;
  }

  return <CustomerShell>{children}</CustomerShell>;
}
