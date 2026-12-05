'use client';

import { useMemo } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { resolveOrganizationPermissions } from '@/lib/auth/branch-admin-permissions';
import HeadOfficeAnalyticsView from '@/components/organization/analytics/BranchAnalyticsView';
import ScopedBranchAnalyticsView from '@/components/organization/branch-admin/BranchAnalyticsView';

export default function OrganizationBranchReportsPage() {
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const permissions = useMemo(
    () => resolveOrganizationPermissions(user, activeRole),
    [user, activeRole]
  );

  if (permissions.canManageAllBranches) {
    return <HeadOfficeAnalyticsView />;
  }

  return <ScopedBranchAnalyticsView />;
}
