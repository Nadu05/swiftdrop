'use client';

import { memo } from 'react';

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
    </div>
  );
}

export default memo(OrganizationWelcome);

