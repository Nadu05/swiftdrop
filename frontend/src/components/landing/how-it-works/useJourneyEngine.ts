'use client';

/**
 * Scroll engine for the delivery journey.
 *
 * Scroll position → distance along the road → direct DOM writes.
 * Nothing here triggers a React render: high-frequency values live in refs,
 * work is batched into one requestAnimationFrame, and listeners are only
 * attached while the journey is near the viewport.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  distanceAtY,
  lengthAtPoint,
  pointAtDistance,
  sampleRoute,
  type Box,
  type RouteModel,
  type RoutePoint,
} from './journey-geometry';
import { JOURNEY_STAGES } from './journey-data';
import { COURIER_CARGO_OFFSET } from './scene/set-pieces';

export interface SceneRefs {
  road: SVGPathElement | null;
  trail: SVGPathElement | null;
  trailGlow: SVGPathElement | null;
  courier: SVGGElement | null;
  courierFlip: SVGGElement | null;
  courierCargo: SVGGElement | null;
  senderParcel: SVGGElement | null;
  senderParcelLabel: SVGGElement | null;
  trackingChip: SVGGElement | null;
  hubGlow: SVGGElement | null;
  hubChip: SVGGElement | null;
  deliveredParcel: SVGGElement | null;
  deliveredBadge: SVGGElement | null;
  statusTag: SVGGElement | null;
  statusText: SVGTextElement | null;
  statusRect: SVGRectElement | null;
  markers: (SVGGElement | null)[];
}

export function createSceneRefs(): SceneRefs {
  return {
    road: null,
    trail: null,
    trailGlow: null,
    courier: null,
    courierFlip: null,
    courierCargo: null,
    senderParcel: null,
    senderParcelLabel: null,
    trackingChip: null,
    hubGlow: null,
    hubChip: null,
    deliveredParcel: null,
    deliveredBadge: null,
    statusTag: null,
    statusText: null,
    statusRect: null,
    markers: [],
  };
}

export interface StageClassNames {
  revealed: string;
  reached: string;
  current: string;
  markerActive: string;
}

interface EngineOptions {
  model: RouteModel | null;
  refs: RefObject<SceneRefs>;
  containerRef: RefObject<HTMLElement | null>;
  stageEls: RefObject<(HTMLElement | null)[]>;
  stageBoxes: Box[] | undefined;
  reducedMotion: boolean;
  classes: StageClassNames;
  onInViewChange?: (inView: boolean) => void;
}

/** Fraction of the viewport height used as the "reading line". */
const FOCUS_LINE = 0.52;
const HANDOVER_PX = 150;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const fmt = (n: number) => Math.round(n * 100) / 100;

export function useJourneyEngine({
  model,
  refs,
  containerRef,
  stageEls,
  stageBoxes,
  reducedMotion,
  classes,
  onInViewChange,
}: EngineOptions) {
  const inViewCb = useRef(onInViewChange);
  inViewCb.current = onInViewChange;

  useLayoutEffect(() => {
    const r = refs.current;
    const container = containerRef.current;
    if (!model || !r || !r.road || !container) return undefined;

    const samples = sampleRoute(r.road);
    const L = samples.length;
    const s = model.scale;
    const cs = model.courierScale;

    const lm = model.markers.map((p) => lengthAtPoint(samples, p));
    const lPickup = lengthAtPoint(samples, model.pickup);
    const lHub = lengthAtPoint(samples, model.hub);
    const lDrop = Math.min(L, lengthAtPoint(samples, model.dropoff));

    // A stage is "reached" when the courier physically gets there.
    // Picked Up only after the hand-over, Delivered only after the hand-over at the door.
    const thresholds = [
      lm[0],
      Math.max(lm[1], lPickup + 2),
      lm[2],
      lm[3],
      lDrop + HANDOVER_PX * 0.8,
    ];

    const appearFrom = lm[0] + (lPickup - lm[0]) * 0.3;
    const appearTo = lm[0] + (lPickup - lm[0]) * 0.55;
    const pickWindow = 80 * s;

    for (const el of [r.trail, r.trailGlow]) {
      if (!el) continue;
      el.style.strokeDasharray = `${L} ${L + 10}`;
      el.style.strokeDashoffset = `${L}`;
    }

    const pt: RoutePoint = { x: 0, y: 0, tx: 1 };
    const revealed = new Array<boolean>(JOURNEY_STAGES.length).fill(false);
    let lastActive = -2;
    let flip = 1;
    let statusShown = '';

    const setOpacity = (el: SVGGElement | null, v: number) => {
      if (el) el.style.opacity = String(fmt(v));
    };
    const place = (el: SVGGElement | null, x: number, y: number, k: number) => {
      if (el) el.setAttribute('transform', `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(k)})`);
    };

    const apply = (D: number, viewportTop: number, vh: number) => {
      // Progress trail.
      const trailLen = Math.min(L, Math.max(0, D));
      const offset = String(fmt(L - trailLen));
      if (r.trail) r.trail.style.strokeDashoffset = offset;
      if (r.trailGlow) r.trailGlow.style.strokeDashoffset = offset;

      // Stage states.
      let active = -1;
      for (let i = 0; i < thresholds.length; i += 1) if (D >= thresholds[i] - 1) active = i;
      const els = stageEls.current ?? [];
      for (let i = 0; i < thresholds.length; i += 1) {
        const el = els[i];
        if (!el) continue;
        const box = stageBoxes?.[i];
        if (!revealed[i]) {
          const topInView = box ? viewportTop + box.y < vh * 0.86 : false;
          if (topInView || D >= thresholds[i] - 1) {
            revealed[i] = true;
            el.classList.add(classes.revealed);
          }
        }
        if (active !== lastActive) {
          el.classList.toggle(classes.reached, i <= active);
          el.classList.toggle(classes.current, i === active);
          r.markers[i]?.classList.toggle(classes.markerActive, i <= active);
        }
      }

      // Courier.
      const cd = Math.min(Math.max(D, 0), lDrop);
      pointAtDistance(samples, cd, pt);
      if (pt.tx > 0.2) flip = 1;
      else if (pt.tx < -0.2) flip = -1;
      const appear = smooth((cd - appearFrom) / Math.max(1, appearTo - appearFrom));
      place(r.courier, pt.x, pt.y, cs);
      setOpacity(r.courier, appear);
      r.courierFlip?.setAttribute('transform', `scale(${flip} 1)`);

      const cargoX = pt.x + flip * COURIER_CARGO_OFFSET[0] * cs;
      const cargoY = pt.y + COURIER_CARGO_OFFSET[1] * cs;

      // Pickup hand-over: sender → courier.
      const tp = smooth((cd - (lPickup - pickWindow)) / pickWindow);
      const [hx, hy] = model.senderHands;
      if (tp <= 0) {
        place(r.senderParcel, hx, hy, s);
        setOpacity(r.senderParcel, 1);
      } else if (tp < 1) {
        const arc = Math.sin(Math.PI * tp) * 16 * s;
        place(r.senderParcel, hx + (cargoX - hx) * tp, hy + (cargoY - hy) * tp - arc, s + (cs - s) * tp);
        setOpacity(r.senderParcel, 1);
      } else {
        setOpacity(r.senderParcel, 0);
      }

      // Order confirmation on the sender's parcel.
      setOpacity(r.senderParcelLabel, smooth((D - (lm[0] - 50 * s)) / (50 * s)));
      const chipIn = smooth((D - lm[0]) / (60 * s));
      const chipOut = smooth((cd - (lPickup + 60 * s)) / (90 * s));
      setOpacity(r.trackingChip, chipIn * (1 - chipOut * 0.65));

      // Branch hub.
      const hubRise = smooth((cd - (lHub - 90 * s)) / (70 * s));
      const hubFall = smooth((cd - (lHub + 80 * s)) / (90 * s));
      setOpacity(r.hubGlow, hubRise * (1 - hubFall));
      setOpacity(r.hubChip, smooth((cd - (lHub - 20 * s)) / (50 * s)));

      // Doorstep hand-over: courier → recipient.
      const h = smooth((D - lDrop) / HANDOVER_PX);
      const [rx, ry] = model.recipientHands;
      if (h > 0) {
        const arc = Math.sin(Math.PI * h) * 14 * s;
        place(r.deliveredParcel, cargoX + (rx - cargoX) * h, cargoY + (ry - cargoY) * h - arc, cs + (s - cs) * h);
        setOpacity(r.deliveredParcel, 1);
      } else {
        setOpacity(r.deliveredParcel, 0);
      }
      setOpacity(r.courierCargo, tp >= 1 && h <= 0 ? 1 : 0);
      setOpacity(r.deliveredBadge, smooth((h - 0.8) / 0.2));

      // Status tag riding above the courier (only once the parcel is in custody).
      const tagVisible = tp >= 1 && active >= 1;
      if (r.statusTag) {
        place(r.statusTag, pt.x, pt.y - 58 * cs, cs);
        setOpacity(r.statusTag, tagVisible ? appear : 0);
      }
      if (tagVisible && r.statusText && r.statusRect) {
        const label = JOURNEY_STAGES[active].status;
        if (label !== statusShown) {
          statusShown = label;
          r.statusText.textContent = label;
          const w = r.statusText.getComputedTextLength() + 20;
          r.statusRect.setAttribute('width', String(fmt(w)));
          r.statusRect.setAttribute('x', String(fmt(-w / 2)));
        }
      }

      lastActive = active;
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const D = reducedMotion ? L + HANDOVER_PX * 4 : distanceAtY(samples, vh * FOCUS_LINE - rect.top);
      apply(D, rect.top, vh);
    };
    const request = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    if (reducedMotion) return undefined;

    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) {
        window.addEventListener('scroll', request, { passive: true });
        window.addEventListener('resize', request);
        request();
      } else {
        window.removeEventListener('scroll', request);
        window.removeEventListener('resize', request);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        listen(entry.isIntersecting);
        inViewCb.current?.(entry.isIntersecting);
      },
      { rootMargin: '25% 0px 25% 0px' },
    );
    io.observe(container);

    return () => {
      io.disconnect();
      listen(false);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [model, refs, containerRef, stageEls, stageBoxes, reducedMotion, classes]);
}

/** Tracks the user's reduced-motion preference. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduced;
}
