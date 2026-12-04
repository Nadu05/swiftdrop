/**
 * Design-space definitions for each environment "set piece".
 *
 * Every set piece is drawn in a 400-unit-wide coordinate system. The road
 * points describe where the delivery route runs through that piece; the
 * geometry engine scales/translates them into page pixels so the art and the
 * route always line up, whatever the layout.
 */
import type { Pt } from './iso';

export const DESIGN_WIDTH = 400;

export interface SetPieceSpec {
  width: number;
  height: number;
  /** Ordered road waypoints through the piece (design units). */
  road: readonly Pt[];
}

export const SENDER_SPEC = {
  width: DESIGN_WIDTH,
  height: 300,
  origin: [250, 95] as Pt,
  road: [
    [60, 70],
    [95, 160],
    [140, 232],
  ] as readonly Pt[],
  /** Road used in the stacked (mobile) layout: hugs the left gutter. */
  stackedRoad: [
    [60, 70],
    [95, 160],
    [140, 232],
    [50, 300],
  ] as readonly Pt[],
  /** Index into road of the "Created" marker (split layout). */
  createdIndex: 0,
  /** Index into road where the courier meets the sender. */
  pickupIndex: 2,
  stackedPickupIndex: 2,
  senderFeet: [209, 190] as Pt,
  senderHands: [197, 174] as Pt,
  chip: [286, 16] as Pt,
} satisfies SetPieceSpec & Record<string, unknown>;

export const HUB_SPEC = {
  width: DESIGN_WIDTH,
  height: 330,
  origin: [235, 55] as Pt,
  road: [
    [112, 85],
    [174, 182],
    [226, 268],
  ] as readonly Pt[],
  stackedRoad: [
    [50, 0],
    [112, 85],
    [174, 182],
    [120, 262],
    [50, 330],
  ] as readonly Pt[],
  hubIndex: 1,
  van: [42, 128] as Pt,
  chip: [290, -8] as Pt,
} satisfies SetPieceSpec & Record<string, unknown>;

export const RECIPIENT_SPEC = {
  width: DESIGN_WIDTH,
  height: 290,
  origin: [125, 105] as Pt,
  road: [
    [255, 20],
    [292, 145],
    [235, 245],
  ] as readonly Pt[],
  stackedRoad: [
    [50, 0],
    [255, 20],
    [292, 145],
    [235, 245],
  ] as readonly Pt[],
  outForDeliveryIndex: 0,
  dropoffIndex: 2,
  recipientFeet: [189, 206] as Pt,
  recipientHands: [198, 188] as Pt,
  badge: [12, 256] as Pt,
} satisfies SetPieceSpec & Record<string, unknown>;

/** Courier sprite: offset of the carried parcel from the wheel contact point (facing right). */
export const COURIER_CARGO_OFFSET: Pt = [-16, -27];
