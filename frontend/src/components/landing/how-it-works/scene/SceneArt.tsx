/**
 * Shared SVG primitives for the delivery journey scene.
 * All art is drawn in "design units"; parents scale it to the layout.
 */
import React from 'react';
import { iso, isoBox, leftFaceRect, poly } from './iso';

export const PALETTE = {
  plotTop: '#10223f',
  plotEdge: '#1b3561',
  plotSideL: '#0a1830',
  plotSideR: '#081427',
  wallL: '#e9eff8',
  wallR: '#b8c7dc',
  roofFront: '#1f3c6e',
  roofBack: '#2b4c84',
  trim: '#0f2547',
  glass: '#7fb3ea',
  glassDim: '#365a8c',
  door: '#173463',
  accent: '#1d68ed',
  accentSoft: '#7cc4fa',
  cardTop: '#dcb98d',
  cardLeft: '#c79d6d',
  cardRight: '#a87f54',
  tape: '#efe0c3',
  skinA: '#b98462',
  skinB: '#7f5539',
  skinC: '#d2a07e',
  hair: '#1c1917',
  navy: '#12305d',
  navyDark: '#0b1d3a',
} as const;

export function SceneDefs() {
  return (
    <defs>
      <linearGradient id="hiw-trail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1d68ed" />
        <stop offset="100%" stopColor="#38bdf8" />
      </linearGradient>
      <radialGradient id="hiw-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7cc4fa" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#7cc4fa" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="hiw-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#020617" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="hiw-window" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#a7d0f7" />
        <stop offset="100%" stopColor="#4f7fb8" />
      </linearGradient>
    </defs>
  );
}

/** A miniature diorama slab: flat iso plot with a little thickness. */
export function GroundPlot({ w, d, depth = 9 }: { w: number; d: number; depth?: number }) {
  const sideL = poly([iso(0, d, 0), iso(w, d, 0), iso(w, d, -depth), iso(0, d, -depth)]);
  const sideR = poly([iso(w, 0, 0), iso(w, d, 0), iso(w, d, -depth), iso(w, 0, -depth)]);
  const top = poly([iso(0, 0), iso(w, 0), iso(w, d), iso(0, d)]);
  const [sx, sy] = iso(w / 2, d / 2);
  return (
    <g>
      <ellipse cx={sx} cy={sy + depth + 6} rx={(w + d) * 0.62} ry={(w + d) * 0.2} fill="url(#hiw-shadow)" />
      <polygon points={sideL} fill={PALETTE.plotSideL} />
      <polygon points={sideR} fill={PALETTE.plotSideR} />
      <polygon points={top} fill={PALETTE.plotTop} stroke={PALETTE.plotEdge} strokeWidth={1} />
    </g>
  );
}

/** Low-poly cone tree, origin at the trunk base. */
export function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse cx={0} cy={1} rx={9} ry={3.5} fill="#020617" opacity={0.35} />
      <rect x={-1.4} y={-8} width={2.8} height={9} rx={1} fill="#4a3a2c" />
      <path d="M0,-34 L10,-7 Q0,-3 -10,-7 Z" fill="#1f5a6e" />
      <path d="M0,-34 L10,-7 Q5,-5 0,-4.5 Z" fill="#17465a" />
    </g>
  );
}

/** Cardboard parcel, origin at its centre. */
export function ParcelBox({
  size = 12,
  labelRef,
  showLabel = true,
}: {
  size?: number;
  labelRef?: React.Ref<SVGGElement>;
  showLabel?: boolean;
}) {
  const h = size * 0.8;
  const half = size / 2;
  const box = isoBox(-half, -half, -h / 2, size, size, h);
  const tapeTop = poly([
    iso(-half, -size * 0.09, h / 2),
    iso(half, -size * 0.09, h / 2),
    iso(half, size * 0.09, h / 2),
    iso(-half, size * 0.09, h / 2),
  ]);
  return (
    <g>
      <polygon points={box.left} fill={PALETTE.cardLeft} />
      <polygon points={box.right} fill={PALETTE.cardRight} />
      <polygon points={box.top} fill={PALETTE.cardTop} />
      <polygon points={tapeTop} fill={PALETTE.tape} opacity={0.9} />
      {showLabel && (
        <g ref={labelRef}>
          <polygon
            points={leftFaceRect(half, -half * 0.7, half * 0.55, -h * 0.28, h * 0.3)}
            fill="#f8fafc"
          />
          <polygon
            points={leftFaceRect(half, -half * 0.5, half * 0.35, -h * 0.12, -h * 0.02)}
            fill="#1e3a8a"
            opacity={0.75}
          />
        </g>
      )}
    </g>
  );
}

type PersonProps = {
  shirt: string;
  pants: string;
  skin: string;
  facing?: 'left' | 'right';
  holding?: boolean;
  hairStyle?: 'short' | 'long';
};

/** Adult figure, origin between the feet. ~40 units tall. */
export function Person({ shirt, pants, skin, facing = 'right', holding = false, hairStyle = 'short' }: PersonProps) {
  return (
    <g transform={facing === 'left' ? 'scale(-1 1)' : undefined}>
      <ellipse cx={0} cy={0.5} rx={8} ry={2.6} fill="#020617" opacity={0.4} />
      {/* legs */}
      <path d="M-3.6,-17 L-3.4,-0.8 L-0.6,-0.8 L-0.4,-17 Z" fill={pants} />
      <path d="M0.4,-17 L0.8,-0.8 L3.6,-0.8 L3.6,-17 Z" fill={pants} opacity={0.85} />
      <path d="M-4,-1.4 h4 v1.6 h-4.6 Z M0.6,-1.4 h4 l0.6,1.6 h-4.6 Z" fill="#0f172a" />
      {/* torso */}
      <path d="M-5,-30 Q-5.4,-31.6 -3,-32 L3,-32 Q5.4,-31.6 5,-30 L4.4,-16 L-4.4,-16 Z" fill={shirt} />
      <path d="M1.5,-32 L3,-32 Q5.4,-31.6 5,-30 L4.4,-16 L2,-16 Z" fill="#0f172a" opacity={0.12} />
      {/* arms */}
      {holding ? (
        <path
          d="M2.6,-30.5 Q6.2,-29 8,-24.5 L9.6,-23.4 L8.6,-21.8 L5.6,-24.2 Q4,-26.6 2.4,-27 Z"
          fill={shirt}
          stroke="#0f172a"
          strokeOpacity={0.15}
          strokeWidth={0.5}
        />
      ) : (
        <path d="M3.6,-30.5 Q5.6,-26 5.2,-19 L3.6,-19 Q3.6,-25 2.6,-28 Z" fill={shirt} />
      )}
      {/* neck + head */}
      <rect x={-1.2} y={-34.4} width={2.4} height={3} fill={skin} />
      <circle cx={0.4} cy={-37.6} r={4.3} fill={skin} />
      {hairStyle === 'short' ? (
        <path d="M-3.9,-38.2 Q-3.6,-42.6 0.6,-42.2 Q4.6,-42 4.6,-38.6 Q2,-40.6 -1.2,-39.8 Q-2.6,-39.2 -3.9,-38.2 Z" fill={PALETTE.hair} />
      ) : (
        <path d="M-4.2,-36 Q-4.6,-42.8 0.6,-42.4 Q4.8,-42.2 4.8,-38.4 Q2.2,-40.4 -0.8,-39.6 L-2,-31.6 Q-4,-32.4 -4.2,-36 Z" fill={PALETTE.hair} />
      )}
    </g>
  );
}

/** Small rounded label used for in-scene confirmations. */
export function SceneChip({
  x,
  y,
  width,
  text,
  subtext,
  icon = 'check',
  tone = 'blue',
}: {
  x: number;
  y: number;
  width: number;
  text: string;
  subtext?: string;
  icon?: 'check' | 'barcode' | 'sync';
  tone?: 'blue' | 'success';
}) {
  const h = subtext ? 30 : 22;
  const iconFill = tone === 'success' ? '#10b981' : PALETTE.accent;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0} y={2} width={width} height={h} rx={7} fill="#020617" opacity={0.35} />
      <rect x={0} y={0} width={width} height={h} rx={7} fill="#f8fafc" />
      <circle cx={12} cy={h / 2} r={7} fill={iconFill} />
      {icon === 'check' && (
        <path
          d={`M8.6,${h / 2} l2.4,2.4 l4.4,-4.6`}
          fill="none"
          stroke="#fff"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {icon === 'barcode' && (
        <g fill="#fff">
          {[8.6, 10.4, 11.6, 13.4, 14.8].map((bx, i) => (
            <rect key={bx} x={bx} y={h / 2 - 3.4} width={i % 2 ? 0.9 : 1.3} height={6.8} />
          ))}
        </g>
      )}
      {icon === 'sync' && (
        <path
          d={`M8.4,${h / 2 - 0.6} a3.8,3.8 0 0 1 7,-1.6 M15.6,${h / 2 + 0.6} a3.8,3.8 0 0 1 -7,1.6`}
          fill="none"
          stroke="#fff"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      )}
      <text x={24} y={subtext ? 12.5 : h / 2 + 3.4} fontSize={9.4} fontWeight={700} fill="#0b1d3a">
        {text}
      </text>
      {subtext && (
        <text x={24} y={23.5} fontSize={7.6} fontWeight={500} fill="#475569">
          {subtext}
        </text>
      )}
    </g>
  );
}
