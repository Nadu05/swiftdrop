'use client';

import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { BranchResponse, DistrictDto, PostalAreaDto } from '@/types/organization.types';
import styles from './ServiceCoverageSection.module.css';

interface SriLankaCoverageMapProps {
  districts: readonly DistrictDto[];
  branches: readonly BranchResponse[];
  highlightedBranchId: number | null;
  selectedDistrictId: number | null;
  onSelectDistrict: (districtId: number | null) => void;
}

/** Geographic bounding box of Sri Lanka used solely for lat/lon -> SVG projection. */
const BOUNDS = {
  minLat: 5.91,
  maxLat: 9.86,
  minLon: 79.64,
  maxLon: 81.9,
} as const;

const SVG_W = 360;
const SVG_H = 480;
const PAD_Y = 24;
const PLOT_H = SVG_H - PAD_Y * 2;
const COS_MID_LAT = Math.cos((7.88 * Math.PI) / 180);
const PLOT_W = PLOT_H * (((BOUNDS.maxLon - BOUNDS.minLon) * COS_MID_LAT) / (BOUNDS.maxLat - BOUNDS.minLat));
const PAD_X = (SVG_W - PLOT_W) / 2;

function project(lat: number, lon: number): [number, number] {
  const x = PAD_X + ((lon - BOUNDS.minLon) / (BOUNDS.maxLon - BOUNDS.minLon)) * PLOT_W;
  const y = PAD_Y + ((BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat)) * PLOT_H;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

/**
 * Geographic coastline coordinates of Sri Lanka (clockwise from Point Pedro).
 * Projected through the same lat/lon transform as database records so all
 * district, branch, and postal-area coordinates align geographically.
 */
const ISLAND_COASTLINE_LATLON: readonly [number, number][] = [
  [9.83, 80.24],
  [9.72, 80.42],
  [9.42, 80.62],
  [9.02, 80.92],
  [8.65, 81.18],
  [8.55, 81.24],
  [8.25, 81.42],
  [7.72, 81.7],
  [7.28, 81.86],
  [6.84, 81.83],
  [6.42, 81.53],
  [6.12, 81.12],
  [5.94, 80.54],
  [5.99, 80.24],
  [6.24, 80.04],
  [6.66, 79.93],
  [6.94, 79.84],
  [7.22, 79.83],
  [7.64, 79.79],
  [8.04, 79.82],
  [8.38, 79.85],
  [8.86, 79.91],
  [9.08, 79.88],
  [9.46, 80.04],
  [9.68, 79.96],
  [9.81, 80.06],
];

function smoothClosedPath(points: readonly [number, number][]): string {
  if (points.length < 3) return '';
  const n = points.length;
  let d = '';
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    if (i === 0) {
      d += `M${p1[0]},${p1[1]}`;
    }
    const c1x = (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1);
    const c1y = (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1);
    const c2x = (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1);
    const c2y = (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1);
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }
  return `${d} Z`;
}

const ISLAND_PATH = smoothClosedPath(ISLAND_COASTLINE_LATLON.map(([lat, lon]) => project(lat, lon)));

export function SriLankaCoverageMap({
  districts,
  branches,
  highlightedBranchId,
  selectedDistrictId,
  onSelectDistrict,
}: SriLankaCoverageMapProps) {
  const prefersReducedMotion = useReducedMotion();

  const { coveredDistrictIds, coveredPostalAreas, branchPoints } = useMemo(() => {
    const districtIds = new Set<number>();
    const areas: Array<PostalAreaDto & { branchId: number; branchName: string }> = [];
    const bPoints: Array<{ branch: BranchResponse; x: number; y: number }> = [];

    for (const branch of branches) {
      if (branch.districtId != null) {
        districtIds.add(branch.districtId);
      }
      if (typeof branch.latitude === 'number' && typeof branch.longitude === 'number') {
        const [x, y] = project(branch.latitude, branch.longitude);
        bPoints.push({ branch, x, y });
      }
      for (const area of branch.assignedPostalAreas ?? []) {
        if (area.districtId != null) {
          districtIds.add(area.districtId);
        }
        if (typeof area.latitude === 'number' && typeof area.longitude === 'number') {
          areas.push({ ...area, branchId: branch.id, branchName: branch.name });
        }
      }
    }

    return {
      coveredDistrictIds: districtIds,
      coveredPostalAreas: areas,
      branchPoints: bPoints,
    };
  }, [branches]);

  const districtNodes = useMemo(() => {
    return districts
      .filter((d) => typeof d.latitude === 'number' && typeof d.longitude === 'number')
      .map((d) => {
        const [x, y] = project(d.latitude as number, d.longitude as number);
        return {
          district: d,
          x,
          y,
          isCovered: coveredDistrictIds.has(d.id),
        };
      });
  }, [districts, coveredDistrictIds]);

  return (
    <div className={styles.mapFrame}>
      <svg
        viewBox={`0 0 ${SVG_W} ${SVG_H}`}
        className={styles.mapSvg}
        role="img"
        aria-label="Sri Lanka service coverage map showing covered and unsupported districts from active branch records"
      >
        <defs>
          <linearGradient id="sd-island-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#102240" />
            <stop offset="100%" stopColor="#0a1830" />
          </linearGradient>
          <radialGradient id="sd-node-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle lat/lon graticule */}
        {[7, 8, 9].map((lat) => {
          const [, gy] = project(lat, BOUNDS.minLon);
          return (
            <line
              key={`lat-${lat}`}
              x1={24}
              y1={gy}
              x2={SVG_W - 24}
              y2={gy}
              stroke="rgba(148, 163, 184, 0.08)"
              strokeDasharray="3 5"
            />
          );
        })}

        {/* Sri Lanka island silhouette */}
        <path
          d={ISLAND_PATH}
          fill="url(#sd-island-fill)"
          stroke="rgba(56, 189, 248, 0.32)"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />

        {/* Assigned postal area micro-dots */}
        {coveredPostalAreas.map((area) => {
          const [ax, ay] = project(area.latitude as number, area.longitude as number);
          const isHighlighted = highlightedBranchId === area.branchId;
          return (
            <circle
              key={`area-${area.id}`}
              cx={ax}
              cy={ay}
              r={isHighlighted ? 3 : 2}
              fill={isHighlighted ? '#7dd3fc' : '#38bdf8'}
              opacity={isHighlighted ? 0.9 : 0.42}
            />
          );
        })}

        {/* District nodes */}
        {districtNodes.map(({ district, x, y, isCovered }) => {
          const isSelected = selectedDistrictId === district.id;
          return (
            <g
              key={district.id}
              transform={`translate(${x} ${y})`}
              className={styles.mapNode}
              onClick={() => onSelectDistrict(isSelected ? null : district.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDistrict(isSelected ? null : district.id);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${district.name} district: ${isCovered ? 'Covered area' : 'Unsupported area'}`}
            >
              {isCovered && (
                <motion.circle
                  r={isSelected ? 17 : 13}
                  fill="url(#sd-node-glow)"
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { scale: [1, 1.18, 1], opacity: [0.65, 0.95, 0.65] }
                  }
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              <circle
                r={isCovered ? (isSelected ? 6 : 4.8) : isSelected ? 4.5 : 3.4}
                fill={isCovered ? '#38bdf8' : '#1e293b'}
                stroke={isSelected ? '#ffffff' : isCovered ? '#e0f2fe' : '#475569'}
                strokeWidth={isSelected ? 2 : 1.2}
              />
              {(isCovered || isSelected) && (
                <text
                  y={-9}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={isSelected ? 700 : 600}
                  fill={isCovered ? '#e0f2fe' : '#94a3b8'}
                  className={styles.mapLabel}
                >
                  {district.name}
                </text>
              )}
            </g>
          );
        })}

        {/* Active branch pins */}
        {branchPoints.map(({ branch, x, y }) => {
          const isHighlighted = highlightedBranchId === branch.id;
          return (
            <g key={`branch-${branch.id}`} transform={`translate(${x} ${y})`}>
              {isHighlighted && !prefersReducedMotion && (
                <motion.circle
                  r={14}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  initial={{ scale: 0.7, opacity: 1 }}
                  animate={{ scale: 1.5, opacity: 0 }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                />
              )}
              <circle
                r={isHighlighted ? 6.5 : 5}
                fill="#1d68ed"
                stroke="#ffffff"
                strokeWidth={1.8}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
