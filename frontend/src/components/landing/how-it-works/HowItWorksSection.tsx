'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { FAILED_OUTCOME, JOURNEY_STAGES } from './journey-data';
import {
  buildRoute,
  type Box,
  type JourneyLayout,
  type JourneyMeasurements,
} from './journey-geometry';
import { JourneyScene } from './JourneyScene';
import { JourneyStageItem } from './JourneyStageItem';
import {
  createSceneRefs,
  useJourneyEngine,
  usePrefersReducedMotion,
  type StageClassNames,
} from './useJourneyEngine';
import styles from './HowItWorksSection.module.css';

const STAGE_CLASSES: StageClassNames = {
  revealed: styles.stageRevealed,
  reached: styles.stageReached,
  current: styles.stageCurrent,
  markerActive: styles.markerActive,
};

const STACKED_BREAKPOINT_PX = 960;

function relativeBox(el: HTMLElement, parentRect: DOMRect): Box {
  const r = el.getBoundingClientRect();
  return {
    x: r.left - parentRect.left,
    y: r.top - parentRect.top,
    width: r.width,
    height: r.height,
  };
}

export function HowItWorksSection() {
  const journeyRef = useRef<HTMLDivElement | null>(null);
  const senderAnchorRef = useRef<HTMLDivElement | null>(null);
  const hubAnchorRef = useRef<HTMLDivElement | null>(null);
  const recipientAnchorRef = useRef<HTMLDivElement | null>(null);
  const stageEls = useRef<(HTMLElement | null)[]>([]);
  const sceneRefs = useRef(createSceneRefs());

  const [measurements, setMeasurements] = useState<JourneyMeasurements | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  const measure = useCallback(() => {
    const container = journeyRef.current;
    const senderEl = senderAnchorRef.current;
    const hubEl = hubAnchorRef.current;
    const recipientEl = recipientAnchorRef.current;
    if (!container || !senderEl || !hubEl || !recipientEl) return;

    const stages: Box[] = [];
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    for (let i = 0; i < JOURNEY_STAGES.length; i += 1) {
      const el = stageEls.current[i];
      if (!el) return;
      stages.push(relativeBox(el, rect));
    }

    const layout: JourneyLayout = window.innerWidth <= STACKED_BREAKPOINT_PX ? 'stacked' : 'split';

    setMeasurements({
      width: rect.width,
      height: rect.height,
      layout,
      sender: relativeBox(senderEl, rect),
      hub: relativeBox(hubEl, rect),
      recipient: relativeBox(recipientEl, rect),
      stages,
    });
  }, []);

  useEffect(() => {
    const container = journeyRef.current;
    if (!container) return undefined;

    let raf = 0;
    const scheduleMeasure = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        measure();
      });
    };

    scheduleMeasure();

    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(container);
    if (senderAnchorRef.current) ro.observe(senderAnchorRef.current);
    if (hubAnchorRef.current) ro.observe(hubAnchorRef.current);
    if (recipientAnchorRef.current) ro.observe(recipientAnchorRef.current);
    for (const el of stageEls.current) {
      if (el) ro.observe(el);
    }

    window.addEventListener('resize', scheduleMeasure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [measure]);

  const routeModel = useMemo(
    () => (measurements ? buildRoute(measurements) : null),
    [measurements],
  );

  useJourneyEngine({
    model: routeModel,
    refs: sceneRefs,
    containerRef: journeyRef,
    stageEls,
    stageBoxes: measurements?.stages,
    reducedMotion,
    classes: STAGE_CLASSES,
  });

  const setStageRef = (index: number) => (el: HTMLElement | null) => {
    stageEls.current[index] = el;
  };

  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="how-it-works-heading">
      <div className={styles.inner}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>HOW IT WORKS</span>
          <h2 id="how-it-works-heading" className={styles.heading}>
            From pickup to your doorstep.
          </h2>
          <p className={styles.intro}>
            Follow how every SwiftDrop parcel moves from booking and courier collection through
            branch operations to verified doorstep delivery.
          </p>
        </header>

        <div ref={journeyRef} className={styles.journey}>
          {routeModel && (
            <JourneyScene
              model={routeModel}
              refs={sceneRefs}
              className={styles.sceneSvg}
              markerClassName={styles.marker}
              conveyorClassName={styles.conveyor}
            />
          )}

          <div className={styles.stagesGrid}>
            {/* Stage 01 – Created */}
            <JourneyStageItem
              stage={JOURNEY_STAGES[0]}
              slotClassName={`${styles.stageSlotLeft} ${styles.row1}`}
              stageRef={setStageRef(0)}
            />

            {/* Sender Home Environment */}
            <div ref={senderAnchorRef} className={styles.anchorSender} aria-hidden="true" />

            {/* Stage 02 – Picked Up */}
            <JourneyStageItem
              stage={JOURNEY_STAGES[1]}
              slotClassName={`${styles.stageSlotRight} ${styles.row2}`}
              stageRef={setStageRef(1)}
            />

            {/* Branch Hub Environment */}
            <div ref={hubAnchorRef} className={styles.anchorHub} aria-hidden="true" />

            {/* Stage 03 – In Transit */}
            <JourneyStageItem
              stage={JOURNEY_STAGES[2]}
              slotClassName={`${styles.stageSlotLeft} ${styles.row3}`}
              stageRef={setStageRef(2)}
            />

            {/* Stage 04 – Out for Delivery */}
            <JourneyStageItem
              stage={JOURNEY_STAGES[3]}
              slotClassName={`${styles.stageSlotRight} ${styles.row4}`}
              stageRef={setStageRef(3)}
            />

            {/* Recipient Home Environment */}
            <div ref={recipientAnchorRef} className={styles.anchorRecipient} aria-hidden="true" />

            {/* Stage 05 – Delivered */}
            <JourneyStageItem
              stage={JOURNEY_STAGES[4]}
              slotClassName={`${styles.stageSlotLeft} ${styles.row5}`}
              stageRef={setStageRef(4)}
            />
          </div>
        </div>

        {/* Exception State: Delivery Failed */}
        <aside className={styles.exceptionBox} aria-label="Failed delivery exception handling">
          <div className={styles.exceptionHeader}>
            <span className={styles.exceptionBadge}>
              <AlertTriangle size={13} aria-hidden="true" />
              <span>Exception: {FAILED_OUTCOME.status}</span>
            </span>
            <h3 className={styles.exceptionTitle}>{FAILED_OUTCOME.title}</h3>
          </div>
          <p className={styles.exceptionBody}>{FAILED_OUTCOME.body}</p>
          <ul className={styles.exceptionPoints}>
            {FAILED_OUTCOME.points.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>
        </aside>

        {/* Final Call to Action */}
        <div className={styles.ctaWrap}>
          <p className={styles.ctaPrompt}>Ready to send a parcel? Book a delivery.</p>
          <div className={styles.ctaActions}>
            <Link href="/book" className={styles.ctaPrimary}>
              <span>Book a Delivery</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/tracking" className={styles.ctaSecondary}>
              <span>Track a Parcel</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
