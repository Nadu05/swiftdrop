/**
 * Minimal isometric projection helpers for the hand-built SVG scene.
 *
 * World axes: +x runs down-right, +y runs down-left, +z is up.
 * Faces visible to the viewer are the top (z = h), the front-left (y = max)
 * and the front-right (x = max).
 */

export type Pt = readonly [number, number];

const COS30 = 0.8660254;
const SIN30 = 0.5;

export function iso(x: number, y: number, z = 0): Pt {
  return [(x - y) * COS30, (x + y) * SIN30 - z];
}

export function poly(points: readonly Pt[]): string {
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

/** Polygon point strings for the three visible faces of an axis-aligned box. */
export function isoBox(x: number, y: number, z: number, w: number, d: number, h: number) {
  const x2 = x + w;
  const y2 = y + d;
  const z2 = z + h;
  return {
    top: poly([iso(x, y, z2), iso(x2, y, z2), iso(x2, y2, z2), iso(x, y2, z2)]),
    left: poly([iso(x, y2, z), iso(x2, y2, z), iso(x2, y2, z2), iso(x, y2, z2)]),
    right: poly([iso(x2, y, z), iso(x2, y2, z), iso(x2, y2, z2), iso(x2, y, z2)]),
  };
}

/** Rectangle drawn on the front-left face plane (y = const). */
export function leftFaceRect(y: number, x1: number, x2: number, z1: number, z2: number): string {
  return poly([iso(x1, y, z1), iso(x2, y, z1), iso(x2, y, z2), iso(x1, y, z2)]);
}

/** Rectangle drawn on the front-right face plane (x = const). */
export function rightFaceRect(x: number, y1: number, y2: number, z1: number, z2: number): string {
  return poly([iso(x, y1, z1), iso(x, y2, z1), iso(x, y2, z2), iso(x, y1, z2)]);
}

/** SVG matrix that maps flat text onto the front-left face plane. */
export const LEFT_FACE_MATRIX = `matrix(${COS30} ${SIN30} 0 1 0 0)`;
/** SVG matrix that maps flat text onto the front-right face plane. */
export const RIGHT_FACE_MATRIX = `matrix(${COS30} ${-SIN30} 0 1 0 0)`;
