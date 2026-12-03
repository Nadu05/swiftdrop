'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react';
import BranchSummaryCards from '@/components/organization/branches/BranchSummaryCards';
import BranchFilters from '@/components/organization/branches/BranchFilters';
import BranchTable from '@/components/organization/branches/BranchTable';
import BranchStatusDialog from '@/components/organization/branches/BranchStatusDialog';
import {
  calculateBranchSummaryMetrics,
  getBranches,
} from '@/api/services/organization.api';
import type {
  BranchResponse,
  BranchStatusFilter,
} from '@/types/organization.types';
import { useAuthStore } from '@/store/auth.store';
import { resolveOrganizationPermissions } from '@/lib/auth/branch-admin-permissions';

export default function OrganizationBranchesPage() {
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const permissions = useMemo(
    () => resolveOrganizationPermissions(user, activeRole),
    [user, activeRole]
  );
  const canAddBranch = permissions.canCreateOrDeactivateBranches;

  const [branches, setBranches] = useState<BranchResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Status Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<BranchStatusFilter>('ALL');

  // Confirmed operation toast banner (Create, Edit, Activate, Deactivate)
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Branch selected for Activate / Deactivate confirmation modal
  const [branchPendingStatusToggle, setBranchPendingStatusToggle] =
    useState<BranchResponse | null>(null);

  const loadLiveBranches = useCallback(async () => {
    try {
      setError(null);
      const data = await getBranches();
      // Enforce branch data isolation: Branch Admins only see their assigned branch
      const scoped = permissions.canManageAllBranches
        ? data
        : data.filter(
            (b) =>
              permissions.authorizedBranchId !== null &&
              Number(b.id) === Number(permissions.authorizedBranchId)
          );
      setBranches(scoped);
    } catch (err: unknown) {
      setBranches([]);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load branch directory from the Organization Service.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [permissions.canManageAllBranches, permissions.authorizedBranchId]);

  useEffect(() => {
    loadLiveBranches();

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const createdCode = searchParams.get('created');
      const updatedCode = searchParams.get('updated');

      if (createdCode) {
        setSuccessBanner(
          `Branch "${createdCode}" was created successfully and the directory has been refreshed.`
        );
        window.history.replaceState({}, '', '/organization/branches');
      } else if (updatedCode) {
        setSuccessBanner(
          `Branch "${updatedCode}" was updated successfully and the directory has been refreshed.`
        );
        window.history.replaceState({}, '', '/organization/branches');
      }
    }
  }, [loadLiveBranches]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    loadLiveBranches();
  }, [loadLiveBranches]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('ALL');
  }, []);

  // Summary metrics derived from the full loaded branch list
  const summaryMetrics = useMemo(
    () => calculateBranchSummaryMetrics(branches),
    [branches]
  );

  // Filtered branch list by search query (code, name, or city) and status filter
  const filteredBranches = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return branches.filter((branch) => {
      if (statusFilter !== 'ALL' && branch.status !== statusFilter) {
        return false;
      }

      if (normalizedQuery.length > 0) {
        const matchesCode = branch.code.toLowerCase().includes(normalizedQuery);
        const matchesName = branch.name.toLowerCase().includes(normalizedQuery);
        const matchesCity = branch.city.toLowerCase().includes(normalizedQuery);
        return matchesCode || matchesName || matchesCity;
      }

      return true;
    });
  }, [branches, searchQuery, statusFilter]);

  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== 'ALL';

  const handleRequestToggleStatus = useCallback((branch: BranchResponse) => {
    setBranchPendingStatusToggle(branch);
  }, []);

  const handleStatusUpdated = useCallback(
    async (updatedBranch: BranchResponse) => {
      setBranchPendingStatusToggle(null);

      // Immediately update local state so table row and summary cards reflect the confirmed change
      setBranches((prev) =>
        prev.map((item) => (item.id === updatedBranch.id ? updatedBranch : item))
      );

      const actionWord =
        updatedBranch.status === 'ACTIVE' ? 'activated' : 'deactivated';
      setSuccessBanner(
        `Branch "${updatedBranch.name}" (${updatedBranch.code}) has been ${actionWord} and is now ${updatedBranch.status}.`
      );

      // Re-fetch authoritative list from the backend
      try {
        const freshList = await getBranches();
        setBranches(freshList);
      } catch {
        // Keep the confirmed updatedBranch in state if the background refresh fails
      }
    },
    []
  );

  return (
    <div className="org-page">
      {/* Confirmed Create / Edit / Status Operation Success Banner */}
      {successBanner && (
        <div className="org-success-banner" role="status" aria-live="polite">
          <div className="org-success-banner__left">
            <CheckCircle2 size={17} className="org-success-banner__icon" aria-hidden="true" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            className="org-success-banner__close"
            onClick={() => setSuccessBanner(null)}
            aria-label="Dismiss success notification"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Figma Frame Context + Page Heading & Primary Action */}
      <header className="org-page-header">
        <div className="org-page-header__titles">
          <p className="org-page-header__eyebrow">Admin / Branch Directory and Staff</p>
          <h1 className="org-page-header__title">Branch Management</h1>
        </div>

        <div className="org-page-header__actions">
          {canAddBranch && (
            <Link
              href="/organization/branches/create"
              className="org-btn org-btn--primary org-btn--add-branch"
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span>Add branch</span>
            </Link>
          )}
        </div>
      </header>

      {/* Branch Summary Cards */}
      <BranchSummaryCards metrics={summaryMetrics} isLoading={isLoading} />

      {/* Search & Status Filter Toolbar */}
      <BranchFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        totalCount={branches.length}
        filteredCount={filteredBranches.length}
        activeCount={summaryMetrics.activeBranches}
        inactiveCount={summaryMetrics.inactiveBranches}
      />

      {/* Branch Directory Table Card */}
      <BranchTable
        branches={filteredBranches}
        totalCount={branches.length}
        isLoading={isLoading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        onRetry={handleRetry}
        onResetFilters={handleResetFilters}
        onToggleStatus={handleRequestToggleStatus}
        canManageBranches={permissions.canManageAllBranches}
        canToggleStatus={permissions.canCreateOrDeactivateBranches}
      />

      {/* Activate / Deactivate Confirmation Dialog */}
      <BranchStatusDialog
        branch={branchPendingStatusToggle}
        isOpen={Boolean(branchPendingStatusToggle)}
        onClose={() => setBranchPendingStatusToggle(null)}
        onStatusUpdated={handleStatusUpdated}
      />
    </div>
  );
}
