'use client';

import Link from 'next/link';
import { memo } from 'react';
import { Plus } from 'lucide-react';

export interface OrganizationWelcomeProps {
  lastUpdatedLabel?: string | null;
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
}

function OrganizationWelcome(_props: OrganizationWelcomeProps) {
  return (
    <div className="org-page-header">
      <div className="org-page-header__titles">
        <p className="org-page-header__eyebrow">Admin / Head Office Operations</p>
        <h1 className="org-page-header__title">Organization Admin Dashboard</h1>
      </div>

      <div className="org-page-header__actions">
        <Link
          href="/organization/branches/create"
          className="org-btn org-btn--primary org-btn--add-branch"
          aria-label="Create a new branch"
        >
          <Plus size={16} aria-hidden="true" />
          <span>Add branch</span>
        </Link>
      </div>
    </div>
  );
}

export default memo(OrganizationWelcome);

