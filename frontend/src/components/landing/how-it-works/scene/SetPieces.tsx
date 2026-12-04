/**
 * The three environment set pieces of the journey: the sender's home,
 * a SwiftDrop branch hub, and the recipient's home. Static art only —
 * moving elements (courier, parcels) live in the scene's dynamic layer.
 */
import React from 'react';
import {
  iso,
  isoBox,
  leftFaceRect,
  poly,
  rightFaceRect,
  LEFT_FACE_MATRIX,
  type Pt,
} from './iso';
import { GroundPlot, PALETTE, Person, SceneChip, Tree } from './SceneArt';
import { HUB_SPEC, RECIPIENT_SPEC, SENDER_SPEC } from './set-pieces';

type Range = readonly [number, number];

interface HouseProps {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  roof: number;
  doorLeft?: Range;
  doorRight?: Range;
  windowsLeft?: readonly Range[];
  windowsRight?: readonly Range[];
  roofFront?: string;
  roofBack?: string;
}

function House({
  x,
  y,
  w,
  d,
  h,
  roof,
  doorLeft,
  doorRight,
  windowsLeft = [],
  windowsRight = [],
  roofFront = PALETTE.roofFront,
  roofBack = PALETTE.roofBack,
}: HouseProps) {
  const x2 = x + w;
  const y2 = y + d;
  const ym = y + d / 2;
  const walls = isoBox(x, y, 0, w, d, h);
  const o = 3; // roof overhang
  const back = poly([iso(x - o, y - o, h - 1.5), iso(x2 + o, y - o, h - 1.5), iso(x2 + o, ym, h + roof), iso(x - o, ym, h + roof)]);
  const gable = poly([iso(x2, y, h), iso(x2, y2, h), iso(x2, ym, h + roof)]);
  const front = poly([iso(x - o, y2 + o, h - 1.5), iso(x2 + o, y2 + o, h - 1.5), iso(x2 + o, ym, h + roof), iso(x - o, ym, h + roof)]);
  const frontEdge = poly([iso(x - o, y2 + o, h - 1.5), iso(x2 + o, y2 + o, h - 1.5), iso(x2 + o, y2 + o, h - 3.5), iso(x - o, y2 + o, h - 3.5)]);
  const chimney = isoBox(x + w * 0.22, y + d * 0.2, h + roof * 0.35, 9, 9, roof * 0.75);

  return (
    <g>
      <polygon points={walls.right} fill={PALETTE.wallR} />
      <polygon points={walls.left} fill={PALETTE.wallL} />
      {/* plinth */}
      <polygon points={leftFaceRect(y2, x, x2, 0, 3)} fill="#94a3b8" opacity={0.55} />
      <polygon points={rightFaceRect(x2, y, y2, 0, 3)} fill="#64748b" opacity={0.55} />
      {windowsLeft.map(([a, b]) => (
        <g key={`wl${a}`}>
          <polygon points={leftFaceRect(y2, a - 1, b + 1, 21, 43)} fill={PALETTE.trim} opacity={0.18} />
          <polygon points={leftFaceRect(y2, a, b, 22, 42)} fill="url(#hiw-window)" />
          <polygon points={leftFaceRect(y2, (a + b) / 2 - 0.5, (a + b) / 2 + 0.5, 22, 42)} fill="#e2e8f0" opacity={0.8} />
        </g>
      ))}
      {windowsRight.map(([a, b]) => (
        <g key={`wr${a}`}>
          <polygon points={rightFaceRect(x2, a, b, 22, 42)} fill={PALETTE.glassDim} />
          <polygon points={rightFaceRect(x2, (a + b) / 2 - 0.5, (a + b) / 2 + 0.5, 22, 42)} fill="#cbd5e1" opacity={0.6} />
        </g>
      ))}
      {doorLeft && (
        <g>
          <polygon points={leftFaceRect(y2, doorLeft[0] - 1.5, doorLeft[1] + 1.5, 0, 36)} fill={PALETTE.trim} opacity={0.2} />
          <polygon points={leftFaceRect(y2, doorLeft[0], doorLeft[1], 0, 34)} fill={PALETTE.door} />
          <polygon points={leftFaceRect(y2, doorLeft[1] - 3.6, doorLeft[1] - 2.4, 15, 18)} fill="#cbd5e1" />
        </g>
      )}
      {doorRight && (
        <g>
          <polygon points={rightFaceRect(x2, doorRight[0] - 1.5, doorRight[1] + 1.5, 0, 36)} fill={PALETTE.trim} opacity={0.25} />
          <polygon points={rightFaceRect(x2, doorRight[0], doorRight[1], 0, 34)} fill={PALETTE.door} />
          <polygon points={rightFaceRect(x2, doorRight[0] + 2.4, doorRight[0] + 3.6, 15, 18)} fill="#cbd5e1" />
        </g>
      )}
      <polygon points={back} fill={roofBack} />
      <polygon points={chimney.left} fill="#cbd5e1" />
      <polygon points={chimney.right} fill="#94a3b8" />
      <polygon points={chimney.top} fill="#475569" />
      <polygon points={gable} fill={PALETTE.wallR} />
      <polygon points={front} fill={roofFront} />
      <polygon points={frontEdge} fill={PALETTE.navyDark} />
    </g>
  );
}

function FlatPath({ from, to, width, color = '#1a3058' }: { from: Pt; to: Pt; width: number; color?: string }) {
  return (
    <line
      x1={from[0]}
      y1={from[1]}
      x2={to[0]}
      y2={to[1]}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

/* ─── Sender's home ─────────────────────────────────────────────────────── */

export function SenderHome({ chipRef }: { chipRef: React.Ref<SVGGElement> }) {
  const [ox, oy] = SENDER_SPEC.origin;
  const walkway = poly([iso(62, 95), iso(80, 95), iso(80, 150), iso(62, 150)]);
  const [wx, wy] = iso(71, 150);
  const [fx, fy] = SENDER_SPEC.senderFeet;
  const [cx, cy] = SENDER_SPEC.chip;

  return (
    <g>
      <g transform={`translate(${ox} ${oy})`}>
        <GroundPlot w={170} d={150} />
        <polygon points={walkway} fill="#1a3058" />
        <FlatPath from={[wx, wy]} to={[wx - 30, wy + 16]} width={9} />
        <polygon points={poly([iso(124, 22), iso(160, 22), iso(160, 92), iso(124, 92)])} fill="#14294b" />
        <House
          x={30}
          y={25}
          w={90}
          d={70}
          h={58}
          roof={34}
          doorLeft={[62, 80]}
          windowsLeft={[
            [38, 54],
            [90, 110],
          ]}
          windowsRight={[
            [40, 58],
            [70, 86],
          ]}
        />
      </g>
      <Tree x={340} y={196} size={0.95} />
      <Tree x={370} y={180} size={0.75} />
      <g transform={`translate(${fx} ${fy})`}>
        <Person shirt="#5b7fb5" pants="#1e293b" skin={PALETTE.skinA} facing="left" holding />
      </g>
      <g ref={chipRef} style={{ opacity: 0 }}>
        <line x1={cx + 12} y1={cy + 30} x2={SENDER_SPEC.senderHands[0]} y2={SENDER_SPEC.senderHands[1] - 10} stroke="#7cc4fa" strokeWidth={0.9} strokeDasharray="2 3" opacity={0.7} />
        <SceneChip x={cx} y={cy} width={108} text="Tracking no. issued" subtext="Delivery record created" icon="barcode" />
      </g>
    </g>
  );
}

/* ─── SwiftDrop branch hub ─────────────────────────────────────────────── */

export function BranchHub({
  chipRef,
  glowRef,
  conveyorClassName,
}: {
  chipRef: React.Ref<SVGGElement>;
  glowRef: React.Ref<SVGGElement>;
  conveyorClassName?: string;
}) {
  const [ox, oy] = HUB_SPEC.origin;
  const walls = isoBox(15, 10, 0, 140, 65, 60);
  const parapet = poly([iso(19, 14, 60), iso(151, 14, 60), iso(151, 71, 60), iso(19, 71, 60)]);
  const hvac = isoBox(40, 24, 60, 22, 14, 8);
  const hvac2 = isoBox(78, 24, 60, 14, 14, 6);
  const belt = isoBox(102, 75, 0, 16, 26, 7);
  const [sx, sy] = iso(30, 75, 47.6);
  const [vx, vy] = HUB_SPEC.van;
  const [cx, cy] = HUB_SPEC.chip;
  const apron = poly([iso(10, 75), iso(160, 75), iso(160, 108), iso(10, 108)]);

  return (
    <g>
      <g transform={`translate(${ox} ${oy})`}>
        <GroundPlot w={170} d={110} />
        <polygon points={apron} fill="#13284a" />
        {[30, 55, 80].map((lx) => (
          <polygon key={lx} points={poly([iso(lx, 80), iso(lx + 1.2, 80), iso(lx + 1.2, 104), iso(lx, 104)])} fill="#2b4a7a" />
        ))}
        <polygon points={walls.right} fill="#a9b9d1" />
        <polygon points={walls.left} fill="#dfe7f3" />
        {/* sign band */}
        <polygon points={leftFaceRect(75, 24, 146, 44, 56)} fill={PALETTE.accent} />
        <g transform={`translate(${sx} ${sy}) ${LEFT_FACE_MATRIX}`}>
          <text x={0} y={0} fontSize={8.4} fontWeight={800} letterSpacing={1.4} fill="#ffffff">
            SWIFTDROP
          </text>
          <text x={76} y={0} fontSize={6.4} fontWeight={600} letterSpacing={0.8} fill="#dbeafe">
            BRANCH
          </text>
        </g>
        {/* loading bays */}
        {[
          [40, 70],
          [95, 125],
        ].map(([a, b]) => (
          <g key={a}>
            <polygon points={leftFaceRect(75, a - 2, b + 2, 0, 34)} fill="#94a3b8" />
            <polygon points={leftFaceRect(75, a, b, 0, 32)} fill="#0b1d3a" />
          </g>
        ))}
        <g ref={glowRef} style={{ opacity: 0 }}>
          <polygon points={leftFaceRect(75, 95, 125, 0, 32)} fill="#7cc4fa" opacity={0.55} />
        </g>
        {[8, 16, 24].map((z) => (
          <polygon key={z} points={leftFaceRect(75, 40, 70, z, z + 0.8)} fill="#1e3a66" />
        ))}
        {/* right face */}
        <polygon points={rightFaceRect(155, 18, 66, 30, 40)} fill={PALETTE.glassDim} />
        <polygon points={rightFaceRect(155, 28, 40, 0, 22)} fill={PALETTE.door} />
        {/* roof */}
        <polygon points={walls.top} fill="#2b4c84" />
        <polygon points={parapet} fill="#1f3c6e" />
        <polygon points={hvac.left} fill="#cbd5e1" />
        <polygon points={hvac.right} fill="#94a3b8" />
        <polygon points={hvac.top} fill="#e2e8f0" />
        <polygon points={hvac2.left} fill="#cbd5e1" />
        <polygon points={hvac2.right} fill="#94a3b8" />
        <polygon points={hvac2.top} fill="#e2e8f0" />
        {/* conveyor */}
        <polygon points={belt.left} fill="#334155" />
        <polygon points={belt.right} fill="#1e293b" />
        <polygon points={belt.top} fill="#475569" />
        <g className={conveyorClassName}>
          {[0, 1, 2].map((i) => {
            const [px, py] = iso(110, 79, 7);
            const box = isoBox(-4, -4, 0, 8, 8, 6);
            return (
              <g key={i} transform={`translate(${px} ${py})`}>
                <g style={{ animationDelay: `${-i * 1.2}s` }}>
                  <polygon points={box.left} fill={PALETTE.cardLeft} />
                  <polygon points={box.right} fill={PALETTE.cardRight} />
                  <polygon points={box.top} fill={PALETTE.cardTop} />
                </g>
              </g>
            );
          })}
        </g>
      </g>

      {/* inter-branch spur + linehaul van */}
      <line x1={vx + 40} y1={vy + 16} x2={132} y2={118} stroke="#1a3058" strokeWidth={10} strokeLinecap="round" />
      <line x1={vx + 40} y1={vy + 16} x2={132} y2={118} stroke="#3b5a8a" strokeWidth={1.2} strokeDasharray="3 4" />
      <g transform={`translate(${vx} ${vy})`}>
        <DeliveryVan />
      </g>
      <text x={8} y={176} fontSize={8.6} fontWeight={700} fill="#a9bbd6">
        Inter-branch transfer
      </text>
      <text x={8} y={187} fontSize={7.6} fontWeight={500} fill="#8196b5">
        only when the route requires it
      </text>

      <g ref={chipRef} style={{ opacity: 0 }}>
        <SceneChip x={cx} y={cy} width={104} text="Status updated" subtext="History recorded" icon="sync" />
      </g>
    </g>
  );
}

/** Isometric delivery van, origin at the rear-left ground corner. */
export function DeliveryVan() {
  const cargo = isoBox(0, 0, 2, 30, 18, 22);
  const cab = isoBox(30, 1, 2, 12, 16, 15);
  const hood = isoBox(30, 1, 17, 6, 16, 2);
  const [w1x, w1y] = iso(8, 18, 2);
  const [w2x, w2y] = iso(35, 18, 2);
  const [gx, gy] = iso(42, 9, 6);
  return (
    <g>
      <ellipse cx={14} cy={18} rx={30} ry={9} fill="#020617" opacity={0.35} />
      <polygon points={cargo.right} fill="#cbd5e1" />
      <polygon points={cargo.left} fill="#f1f5f9" />
      <polygon points={cargo.top} fill="#ffffff" />
      <polygon points={leftFaceRect(18, 3, 27, 9, 13)} fill={PALETTE.accent} />
      <polygon points={cab.right} fill="#b6c4d8" />
      <polygon points={cab.left} fill="#e2e8f0" />
      <polygon points={cab.top} fill="#f8fafc" />
      <polygon points={hood.top} fill="#f8fafc" />
      <polygon points={rightFaceRect(42, 3, 15, 9, 15)} fill={PALETTE.glassDim} />
      <polygon points={leftFaceRect(17, 32, 40, 9, 15)} fill="#4f7fb8" />
      <ellipse cx={w1x} cy={w1y} rx={3.2} ry={3.8} fill="#0b1220" />
      <ellipse cx={w2x} cy={w2y} rx={3.2} ry={3.8} fill="#0b1220" />
      <circle cx={gx} cy={gy} r={1.4} fill="#e0f2fe" />
    </g>
  );
}

/* ─── Recipient's home ─────────────────────────────────────────────────── */

export function RecipientHome({ badgeRef }: { badgeRef: React.Ref<SVGGElement> }) {
  const [ox, oy] = RECIPIENT_SPEC.origin;
  const walkway = poly([iso(115, 55), iso(160, 55), iso(160, 73), iso(115, 73)]);
  const [wx, wy] = iso(160, 64);
  const [fx, fy] = RECIPIENT_SPEC.recipientFeet;
  const [bx, by] = RECIPIENT_SPEC.badge;
  const hedge = isoBox(4, 108, 0, 60, 8, 7);

  return (
    <g>
      <g transform={`translate(${ox} ${oy})`}>
        <GroundPlot w={160} d={130} />
        <polygon points={walkway} fill="#1a3058" />
        <FlatPath from={[wx, wy]} to={[wx + 14, wy + 14]} width={9} />
        <House
          x={25}
          y={30}
          w={90}
          d={70}
          h={58}
          roof={34}
          doorRight={[55, 73]}
          windowsLeft={[
            [40, 58],
            [75, 95],
          ]}
          windowsRight={[
            [36, 48],
            [80, 94],
          ]}
          roofFront="#22406f"
          roofBack="#2e5088"
        />
        <polygon points={hedge.left} fill="#1d5568" />
        <polygon points={hedge.right} fill="#164556" />
        <polygon points={hedge.top} fill="#256a80" />
      </g>
      <Tree x={30} y={172} size={0.85} />
      <Tree x={242} y={186} size={0.8} />
      <g transform={`translate(${fx} ${fy})`}>
        <Person shirt="#dbe4f0" pants="#334155" skin={PALETTE.skinB} facing="right" holding hairStyle="long" />
      </g>
      <g ref={badgeRef} style={{ opacity: 0 }}>
        <SceneChip x={bx} y={by} width={136} text="Delivered successfully" subtext="Status & history updated" tone="success" />
      </g>
    </g>
  );
}
