'use client';

import CustomerShell from '@/components/CustomerShell';
import { useAuthStore } from '@/store/auth.store';
import { useCurrentUser } from '@/hooks/api/use-auth';

export default function TrackingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useCurrentUser();
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return <>{children}</>;
  }

  return <CustomerShell>{children}</CustomerShell>;
}
