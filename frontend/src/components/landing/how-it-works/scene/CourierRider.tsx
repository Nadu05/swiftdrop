/**
 * Courier on a delivery scooter, facing right. Origin = wheel contact point.
 * The carried parcel group is exposed through a ref so the scroll engine can
 * show it only while the parcel is actually in the courier's custody.
 */
import React from 'react';
import { ParcelBox, PALETTE } from './SceneArt';
import { COURIER_CARGO_OFFSET } from './set-pieces';

export const PARCEL_SIZE = 11;

export function CourierRider({ cargoRef }: { cargoRef: React.Ref<SVGGElement> }) {
  const [cx, cy] = COURIER_CARGO_OFFSET;
  return (
    <g>
      <ellipse cx={0} cy={0.6} rx={21} ry={3.8} fill="#020617" opacity={0.45} />
      {/* wheels */}
      <circle cx={-13} cy={-4.6} r={4.6} fill="#0b1220" />
      <circle cx={-13} cy={-4.6} r={1.9} fill="#94a3b8" />
      <circle cx={14} cy={-4.6} r={4.6} fill="#0b1220" />
      <circle cx={14} cy={-4.6} r={1.9} fill="#94a3b8" />
      {/* rear body + deck */}
      <path d="M-20,-8 Q-21,-17 -12,-18 L-1,-18 Q2.4,-18 2.4,-14 L2.4,-8 Z" fill="#eef2f7" />
      <path d="M-20,-8 Q-20.6,-12 -18.6,-14 L2.4,-14 L2.4,-8 Z" fill="#cbd5e1" />
      <rect x={-3} y={-10.5} width={13} height={3.2} rx={1} fill="#94a3b8" />
      {/* rack */}
      <path d="M-23,-17 L-10,-17" stroke="#64748b" strokeWidth={1.4} strokeLinecap="round" />
      {/* seat */}
      <rect x={-14} y={-21} width={13} height={3.4} rx={1.6} fill="#0f172a" />
      {/* leg shield + fork */}
      <path d="M7.6,-8 L10,-24.5 L14.2,-25.4 L16.4,-9 Z" fill={PALETTE.accent} />
      <path d="M14.2,-25.4 L16.4,-9 L13.2,-8.4 L11.8,-24.8 Z" fill="#1550c0" />
      <path d="M10,-10 Q14,-13.6 18.4,-9.4" fill="none" stroke="#e2e8f0" strokeWidth={1.6} />
      <path d="M12.6,-25 L11.6,-31.4" stroke="#334155" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M8.6,-31.6 L14.6,-31.2" stroke="#0f172a" strokeWidth={1.8} strokeLinecap="round" />
      <circle cx={15.8} cy={-20.4} r={1.4} fill="#e0f2fe" />
      {/* rider: legs */}
      <path d="M-9,-23 L2.4,-23.2 L3.4,-19.2 L-8.4,-19 Z" fill="#1e293b" />
      <path d="M0.8,-22.6 L4.2,-21.8 L6.4,-10.6 L3.4,-10.2 Z" fill="#1e293b" />
      <path d="M2.6,-10.8 h5.2 v2 h-5.8 Z" fill="#0f172a" />
      {/* torso */}
      <path d="M-9.6,-21.6 L-2.6,-21.8 L1.4,-34.6 Q0.4,-37.8 -3,-37.8 L-7,-37 Q-10.6,-30.4 -9.6,-21.6 Z" fill={PALETTE.navy} />
      <path d="M-9.9,-28.2 L-1,-28.4 L-1.6,-26.6 L-9.9,-26.4 Z" fill={PALETTE.accentSoft} />
      {/* arm */}
      <path d="M-2.2,-35 Q4,-33.6 10.4,-30.8" fill="none" stroke={PALETTE.navy} strokeWidth={3.4} strokeLinecap="round" />
      <circle cx={10.6} cy={-30.8} r={1.5} fill={PALETTE.skinC} />
      {/* head + helmet */}
      <circle cx={-1} cy={-42} r={4.5} fill={PALETTE.skinC} />
      <path d="M-5.8,-42.2 Q-5.8,-48.6 -0.6,-48.6 Q4.9,-48.6 4.9,-42.8 L4.9,-41.8 L-5.8,-41.8 Z" fill="#f1f5f9" />
      <path d="M-5.4,-44.6 Q-0.6,-46.4 4.6,-44.6 L4.8,-43.4 Q-0.6,-45 -5.6,-43.2 Z" fill={PALETTE.accent} />
      <path d="M1.8,-42 L5.2,-42 L4.9,-39.8 L2.2,-40.2 Z" fill="#0f172a" opacity={0.75} />
      {/* parcel in custody */}
      <g ref={cargoRef} transform={`translate(${cx} ${cy})`} style={{ opacity: 0 }}>
        <ParcelBox size={PARCEL_SIZE} showLabel />
      </g>
    </g>
  );
}
