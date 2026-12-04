'use client';

/**
 * The SVG layer of the journey: road, progress trail, set pieces, stage
 * markers, the courier and the parcel. Purely presentational — every moving
 * part is positioned by `useJourneyEngine` through the refs bag.
 */
import React from 'react';
import type { RouteModel } from './journey-geometry';
import type { SceneRefs } from './useJourneyEngine';
import { CourierRider, PARCEL_SIZE } from './scene/CourierRider';
import { ParcelBox, SceneDefs } from './scene/SceneArt';
import { BranchHub, RecipientHome, SenderHome } from './scene/SetPieces';

interface JourneySceneProps {
  model: RouteModel;
  refs: React.RefObject<SceneRefs>;
  className?: string;
  markerClassName: string;
  conveyorClassName: string;
}

export function JourneyScene({ model, refs, className, markerClassName, conveyorClassName }: JourneySceneProps) {
  const r = refs.current;
  const { width, height, pieces, roadWidth, scale, courierScale } = model;
  const set =
    <K extends keyof Omit<SceneRefs, 'markers'>>(key: K) =>
    (el: SceneRefs[K] | null) => {
      (r as SceneRefs)[key] = el as SceneRefs[K];
    };
  const pieceTransform = (p: { x: number; y: number; s: number }) => `translate(${p.x} ${p.y}) scale(${p.s})`;
  const markerR = Math.max(8, 9.5 * scale);

  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs />

      {/* Road */}
      <path d={model.d} fill="none" stroke="#1d3560" strokeWidth={roadWidth + 5} strokeLinecap="round" />
      <path ref={set('road')} d={model.d} fill="none" stroke="#0d1b33" strokeWidth={roadWidth} strokeLinecap="round" />
      <path
        d={model.d}
        fill="none"
        stroke="#34507e"
        strokeWidth={1.3}
        strokeDasharray="7 10"
        strokeLinecap="round"
      />

      {/* Progress trail */}
      <path
        ref={set('trailGlow')}
        d={model.d}
        fill="none"
        stroke="#38bdf8"
        strokeOpacity={0.16}
        strokeWidth={roadWidth * 0.9}
        strokeLinecap="round"
      />
      <path
        ref={set('trail')}
        d={model.d}
        fill="none"
        stroke="url(#hiw-trail)"
        strokeWidth={Math.max(3, roadWidth * 0.22)}
        strokeLinecap="round"
      />

      {/* Environment */}
      <g transform={pieceTransform(pieces.sender)}>
        <SenderHome chipRef={set('trackingChip')} />
      </g>
      <g transform={pieceTransform(pieces.hub)}>
        <BranchHub chipRef={set('hubChip')} glowRef={set('hubGlow')} conveyorClassName={conveyorClassName} />
      </g>
      <g transform={pieceTransform(pieces.recipient)}>
        <RecipientHome badgeRef={set('deliveredBadge')} />
      </g>

      {/* Stage markers */}
      {model.markers.map(([mx, my], i) => (
        <g
          key={i}
          ref={(el) => {
            (r as SceneRefs).markers[i] = el;
          }}
          className={markerClassName}
          transform={`translate(${mx} ${my})`}
        >
          <circle r={markerR + 5} data-part="halo" />
          <circle r={markerR} data-part="dot" />
          <text y={markerR * 0.36} textAnchor="middle" fontSize={markerR * 1.02} fontWeight={800} data-part="num">
            {i + 1}
          </text>
        </g>
      ))}

      {/* Parcel waiting with the sender */}
      <g ref={set('senderParcel')}>
        <ParcelBox size={PARCEL_SIZE} labelRef={set('senderParcelLabel')} />
      </g>

      {/* Courier */}
      <g ref={set('courier')} style={{ opacity: 0 }}>
        <g ref={set('courierFlip')}>
          <CourierRider cargoRef={set('courierCargo')} />
        </g>
      </g>

      {/* Parcel being handed to the recipient */}
      <g ref={set('deliveredParcel')} style={{ opacity: 0 }}>
        <ParcelBox size={PARCEL_SIZE} />
      </g>

      {/* Status tag */}
      <g ref={set('statusTag')} style={{ opacity: 0 }} transform={`scale(${courierScale})`}>
        <rect ref={set('statusRect')} x={-40} y={-11} width={80} height={20} rx={10} fill="#0b1d3a" stroke="#3b82f6" strokeWidth={1} />
        <text ref={set('statusText')} x={0} y={2.2} textAnchor="middle" fontSize={9} fontWeight={700} fill="#e0f2fe" />
      </g>
    </svg>
  );
}
