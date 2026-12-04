/**
 * Pure geometry for the delivery route.
 *
 * Measured DOM rectangles (set-piece anchors and stage articles) are turned
 * into one continuous SVG road. The road is sampled once per layout so the
 * scroll engine can map a scroll position to a distance along the road
 * without touching the SVG API on every frame.
 */
import type { Pt } from './scene/iso';
import { DESIGN_WIDTH, HUB_SPEC, RECIPIENT_SPEC, SENDER_SPEC } from './scene/set-pieces';

export type JourneyLayout = 'split' | 'stacked';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface JourneyMeasurements {
  width: number;
  height: number;
  layout: JourneyLayout;
  sender: Box;
  hub: Box;
  recipient: Box;
  stages: Box[];
}

export interface PiecePlacement {
  x: number;
  y: number;
  s: number;
}

export interface RouteModel {
  width: number;
  height: number;
  layout: JourneyLayout;
  d: string;
  /** Scale of the design units in page pixels. */
  scale: number;
  roadWidth: number;
  courierScale: number;
  pieces: { sender: PiecePlacement; hub: PiecePlacement; recipient: PiecePlacement };
  markers: Pt[];
  pickup: Pt;
  hub: Pt;
  dropoff: Pt;
  senderHands: Pt;
  recipientHands: Pt;
}

const GUTTER_X = 24;

function place(box: Box): PiecePlacement {
  return { x: box.x, y: box.y, s: box.width / DESIGN_WIDTH };
}

function toPage(p: PiecePlacement, [x, y]: Pt): Pt {
  return [p.x + x * p.s, p.y + y * p.s];
}

/** Catmull–Rom spline through the points, emitted as cubic Béziers. */
export function smoothPath(points: readonly Pt[]): string {
  if (points.length === 0) return '';
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(points[0][0])},${f(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

export function buildRoute(m: JourneyMeasurements): RouteModel {
  const sender = place(m.sender);
  const hub = place(m.hub);
  const recipient = place(m.recipient);
  const scale = sender.s;
  const stacked = m.layout === 'stacked';

  const senderRoad = (stacked ? SENDER_SPEC.stackedRoad : SENDER_SPEC.road).map((p) => toPage(sender, p));
  const hubRoad = (stacked ? HUB_SPEC.stackedRoad : HUB_SPEC.road).map((p) => toPage(hub, p));
  const recipientRoad = (stacked ? RECIPIENT_SPEC.stackedRoad : RECIPIENT_SPEC.road).map((p) =>
    toPage(recipient, p),
  );

  const pickup = senderRoad[stacked ? SENDER_SPEC.stackedPickupIndex : SENDER_SPEC.pickupIndex];
  const hubPoint = hubRoad[HUB_SPEC.hubIndex];
  const dropoff = recipientRoad[RECIPIENT_SPEC.dropoffIndex];

  const points: Pt[] = [];
  let markers: Pt[];

  if (stacked) {
    const [s0, s1, s2, s3] = m.stages;
    const gutter = (box: Box): Pt[] => [
      [GUTTER_X, box.y + 20],
      [GUTTER_X, box.y + box.height - 4],
    ];
    const m0: Pt = [GUTTER_X, s0.y + 20];
    const m1: Pt = [GUTTER_X, s1.y + 20];
    const m2: Pt = [GUTTER_X, s2.y + 20];
    const m3: Pt = [GUTTER_X, s3.y + 20];
    points.push([GUTTER_X, Math.max(0, s0.y - 24)], ...gutter(s0));
    points.push(...senderRoad);
    points.push(...gutter(s1));
    points.push(...hubRoad);
    points.push(...gutter(s2), ...gutter(s3));
    points.push(...recipientRoad);
    markers = [m0, m1, m2, m3, dropoff];
  } else {
    const first = senderRoad[0];
    if (first[1] > 8) points.push([first[0], 0]);
    points.push(...senderRoad);
    const senderExit = senderRoad[senderRoad.length - 1];
    const hubEntry = hubRoad[0];
    if (hubEntry[1] - senderExit[1] > 60) {
      points.push([sender.x + 120 * scale, (senderExit[1] + hubEntry[1]) / 2]);
    }
    points.push(...hubRoad);
    const hubExit = hubRoad[hubRoad.length - 1];
    const recipientEntry = recipientRoad[0];
    if (recipientEntry[1] - hubExit[1] > 60) {
      points.push([hub.x + 320 * scale, (hubExit[1] + recipientEntry[1]) / 2]);
    }
    points.push(...recipientRoad);
    markers = [
      senderRoad[SENDER_SPEC.createdIndex],
      pickup,
      hubPoint,
      recipientRoad[RECIPIENT_SPEC.outForDeliveryIndex],
      dropoff,
    ];
  }

  return {
    width: m.width,
    height: m.height,
    layout: m.layout,
    d: smoothPath(points),
    scale,
    roadWidth: Math.min(26, Math.max(16, 24 * scale)),
    courierScale: stacked ? Math.min(scale, 0.9) : scale,
    pieces: { sender, hub, recipient },
    markers,
    pickup,
    hub: hubPoint,
    dropoff,
    senderHands: toPage(sender, SENDER_SPEC.senderHands),
    recipientHands: toPage(recipient, RECIPIENT_SPEC.recipientHands),
  };
}

/* ─── Sampling ─────────────────────────────────────────────────────────── */

export interface RouteSamples {
  length: number;
  step: number;
  xs: Float32Array;
  ys: Float32Array;
  /** Running maximum of y, so y → distance lookups are always monotonic. */
  yMono: Float32Array;
}

export function sampleRoute(path: SVGPathElement): RouteSamples {
  const length = path.getTotalLength();
  const count = Math.min(4000, Math.max(200, Math.ceil(length / 3)));
  const step = length / count;
  const xs = new Float32Array(count + 1);
  const ys = new Float32Array(count + 1);
  const yMono = new Float32Array(count + 1);
  let maxY = -Infinity;
  for (let i = 0; i <= count; i += 1) {
    const p = path.getPointAtLength(i * step);
    xs[i] = p.x;
    ys[i] = p.y;
    maxY = Math.max(maxY, p.y);
    yMono[i] = maxY;
  }
  return { length, step, xs, ys, yMono };
}

/** Distance along the road of the sample nearest to `pt`. */
export function lengthAtPoint(samples: RouteSamples, [px, py]: Pt): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.xs.length; i += 1) {
    const dx = samples.xs[i] - px;
    const dy = samples.ys[i] - py;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best * samples.step;
}

/**
 * Maps a vertical position (container px) to a distance along the road.
 * Beyond the end of the road the overshoot is added, which lets the final
 * hand-over play out as the reader keeps scrolling.
 */
export function distanceAtY(samples: RouteSamples, y: number): number {
  const { yMono, step, length } = samples;
  const last = yMono.length - 1;
  if (y <= yMono[0]) return y - yMono[0];
  if (y >= yMono[last]) return length + (y - yMono[last]);
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (yMono[mid] <= y) lo = mid;
    else hi = mid;
  }
  const span = yMono[hi] - yMono[lo];
  const frac = span > 0 ? (y - yMono[lo]) / span : 0;
  return (lo + frac) * step;
}

export interface RoutePoint {
  x: number;
  y: number;
  /** Horizontal component of the normalised tangent. */
  tx: number;
}

export function pointAtDistance(samples: RouteSamples, distance: number, out: RoutePoint): RoutePoint {
  const { xs, ys, step } = samples;
  const last = xs.length - 1;
  const f = Math.min(last, Math.max(0, distance / step));
  const i = Math.min(last - 1, Math.floor(f));
  const t = f - i;
  out.x = xs[i] + (xs[i + 1] - xs[i]) * t;
  out.y = ys[i] + (ys[i + 1] - ys[i]) * t;
  const a = Math.max(0, i - 2);
  const b = Math.min(last, i + 3);
  const dx = xs[b] - xs[a];
  const dy = ys[b] - ys[a];
  const len = Math.hypot(dx, dy) || 1;
  out.tx = dx / len;
  return out;
}
