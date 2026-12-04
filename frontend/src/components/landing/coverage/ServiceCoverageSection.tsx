'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { OrganizationApiError } from '@/api/services/organization.api';
import {
  useActiveBranches,
  useDistricts,
  useResolveBranchByPostalCode,
} from '@/hooks/api/use-organization';
import type { BranchResolutionResponse, BranchResponse } from '@/types/organization.types';
import { SriLankaCoverageMap } from './SriLankaCoverageMap';
import styles from './ServiceCoverageSection.module.css';

const POSTAL_CODE_REGEX = /^\d{5}$/;

type CheckerState =
  | { kind: 'idle' }
  | { kind: 'invalid'; message: string }
  | { kind: 'covered'; postalCode: string; result: BranchResolutionResponse }
  | { kind: 'unsupported'; postalCode: string; message: string }
  | { kind: 'error'; message: string };

export function ServiceCoverageSection() {
  const prefersReducedMotion = useReducedMotion();
  const branchesQuery = useActiveBranches();
  const districtsQuery = useDistricts();
  const resolveMutation = useResolveBranchByPostalCode();

  const [postalInput, setPostalInput] = useState('');
  const [checkerState, setCheckerState] = useState<CheckerState>({ kind: 'idle' });
  const [selectedDistrictId, setSelectedDistrictId] = useState<number | null>(null);

  const branches = branchesQuery.data ?? [];
  const districts = districtsQuery.data ?? [];

  const isLoading = branchesQuery.isLoading || districtsQuery.isLoading;
  const isError = branchesQuery.isError || districtsQuery.isError;
  const hasCoverageData = branches.length > 0;

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.id === selectedDistrictId) ?? null,
    [districts, selectedDistrictId]
  );

  const branchesForSelectedDistrict = useMemo(() => {
    if (!selectedDistrictId) return branches;
    return branches.filter((b) => {
      if (b.districtId === selectedDistrictId) return true;
      return (b.assignedPostalAreas ?? []).some((a) => a.districtId === selectedDistrictId);
    });
  }, [branches, selectedDistrictId]);

  const highlightedBranchId =
    checkerState.kind === 'covered' ? checkerState.result.branchId : null;

  const handleRetry = () => {
    void branchesQuery.refetch();
    void districtsQuery.refetch();
  };

  const handleCheckPostalCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = postalInput.trim();

    if (!POSTAL_CODE_REGEX.test(trimmed)) {
      setCheckerState({
        kind: 'invalid',
        message: 'Enter a valid 5-digit postal code.',
      });
      return;
    }

    try {
      const result = await resolveMutation.mutateAsync(trimmed);
      setCheckerState({
        kind: 'covered',
        postalCode: trimmed,
        result,
      });
    } catch (err) {
      if (err instanceof OrganizationApiError && err.isUnsupportedServiceArea) {
        setCheckerState({
          kind: 'unsupported',
          postalCode: trimmed,
          message: err.message,
        });
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to check postal code availability right now.';
      setCheckerState({ kind: 'error', message });
    }
  };

  const visibleBranches: readonly BranchResponse[] = selectedDistrict
    ? branchesForSelectedDistrict
    : branches;

  return (
    <section
      id="branches"
      className={styles.section}
      aria-labelledby="service-coverage-heading"
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>SERVICE COVERAGE</span>
          <h2 id="service-coverage-heading" className={styles.heading}>
            Our Delivery Network
          </h2>
          <p className={styles.description}>Discover where SwiftDrop delivers.</p>
        </header>

        {isLoading ? (
          <div className={styles.stateBox} role="status" aria-live="polite">
            <Loader2 size={26} className={styles.spin} aria-hidden="true" />
            <span>Loading live service coverage from active branches...</span>
          </div>
        ) : isError ? (
          <div className={styles.stateBox} role="alert">
            <AlertCircle size={26} color="#f87171" aria-hidden="true" />
            <span>
              Unable to load service coverage information right now. Please try again.
            </span>
            <button type="button" onClick={handleRetry} className={styles.retryBtn}>
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : !hasCoverageData ? (
          <div className={styles.stateBox}>
            <MapPin size={26} color="#64748b" aria-hidden="true" />
            <span>No active delivery coverage zones are currently configured.</span>
          </div>
        ) : (
          <motion.div
            className={styles.grid}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Left: Sri Lanka Coverage Map + Legend */}
            <div className={styles.mapPanel}>
              <SriLankaCoverageMap
                districts={districts}
                branches={branches}
                highlightedBranchId={highlightedBranchId}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
              />

              <div className={styles.legend} aria-label="Coverage map legend">
                <span className={styles.legendItem}>
                  <span className={styles.legendDotCovered} aria-hidden="true" />
                  <span>Covered area</span>
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.legendDotUnsupported} aria-hidden="true" />
                  <span>Unsupported area</span>
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.legendDotBranch} aria-hidden="true" />
                  <span>Active branch</span>
                </span>
              </div>
            </div>

            {/* Right: Postal-Code Availability Checker + Active Branch Coverage */}
            <div className={styles.sidePanel}>
              <div className={styles.checkerCard}>
                <h3 className={styles.checkerTitle}>Check postal-code availability</h3>
                <p className={styles.checkerSubtitle}>
                  Enter a 5-digit Sri Lankan postal code to verify whether an active SwiftDrop
                  branch serves that area.
                </p>

                <form onSubmit={handleCheckPostalCode} className={styles.checkerForm} noValidate>
                  <div className={styles.inputWrap}>
                    <Search size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      value={postalInput}
                      onChange={(e) => {
                        setPostalInput(e.target.value);
                        if (checkerState.kind !== 'idle') {
                          setCheckerState({ kind: 'idle' });
                        }
                      }}
                      placeholder="Enter 5-digit postal code"
                      aria-label="5-digit postal code"
                      className={styles.input}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resolveMutation.isPending}
                    className={styles.submitBtn}
                  >
                    {resolveMutation.isPending ? (
                      <>
                        <Loader2 size={15} className={styles.spin} aria-hidden="true" />
                        <span>Checking...</span>
                      </>
                    ) : (
                      <span>Check</span>
                    )}
                  </button>
                </form>

                {checkerState.kind === 'invalid' && (
                  <div className={`${styles.resultBox} ${styles.resultError}`} role="alert">
                    <AlertCircle size={18} aria-hidden="true" />
                    <div>
                      <span className={styles.resultTitle}>Invalid postal code</span>
                      <span className={styles.resultMeta}>{checkerState.message}</span>
                    </div>
                  </div>
                )}

                {checkerState.kind === 'covered' && (
                  <div className={`${styles.resultBox} ${styles.resultSuccess}`} role="status">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <div>
                      <span className={styles.resultTitle}>
                        Serviceable — {checkerState.postalCode}
                      </span>
                      <span className={styles.resultMeta}>
                        Covered by {checkerState.result.branchName} ({checkerState.result.branchCode}).
                      </span>
                    </div>
                  </div>
                )}

                {checkerState.kind === 'unsupported' && (
                  <div
                    className={`${styles.resultBox} ${styles.resultUnsupported}`}
                    role="status"
                  >
                    <XCircle size={18} aria-hidden="true" />
                    <div>
                      <span className={styles.resultTitle}>
                        Not currently serviceable — {checkerState.postalCode}
                      </span>
                      <span className={styles.resultMeta}>{checkerState.message}</span>
                    </div>
                  </div>
                )}

                {checkerState.kind === 'error' && (
                  <div className={`${styles.resultBox} ${styles.resultError}`} role="alert">
                    <AlertCircle size={18} aria-hidden="true" />
                    <div>
                      <span className={styles.resultTitle}>Could not verify postal code</span>
                      <span className={styles.resultMeta}>{checkerState.message}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className={styles.detailsCard}>
                <h3 className={styles.detailsHeading}>
                  {selectedDistrict
                    ? `${selectedDistrict.name} District Coverage`
                    : 'Active Branches'}
                </h3>

                {visibleBranches.length === 0 ? (
                  <p className={styles.checkerSubtitle} style={{ marginBottom: 0 }}>
                    No active branch currently covers {selectedDistrict?.name ?? 'this area'}.
                  </p>
                ) : (
                  <ul className={styles.branchList}>
                    {visibleBranches.map((branch) => {
                      const areaCount = branch.assignedPostalAreas?.length ?? 0;
                      return (
                        <li key={branch.id} className={styles.branchItem}>
                          <div>
                            <div className={styles.branchName}>{branch.name}</div>
                            <div className={styles.branchSub}>
                              {branch.city}
                              {areaCount > 0 ? ` · ${areaCount} assigned postal areas` : ''}
                            </div>
                          </div>
                          <span className={styles.branchCode}>{branch.code}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
