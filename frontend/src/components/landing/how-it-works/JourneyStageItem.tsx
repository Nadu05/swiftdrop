import React from 'react';
import type { JourneyStage } from './journey-data';
import styles from './HowItWorksSection.module.css';

interface JourneyStageItemProps {
  stage: JourneyStage;
  slotClassName: string;
  stageRef: (el: HTMLElement | null) => void;
}

export function JourneyStageItem({ stage, slotClassName, stageRef }: JourneyStageItemProps) {
  return (
    <article
      ref={stageRef}
      className={`${styles.stage} ${slotClassName}`}
      aria-labelledby={`hiw-stage-${stage.id}`}
    >
      <div className={styles.stageMeta}>
        <span className={styles.stageNum}>STAGE {stage.number}</span>
        <span className={styles.statusPill}>
          <span className={styles.statusDot} aria-hidden="true" />
          <span>Status: {stage.status}</span>
        </span>
      </div>

      <h3 id={`hiw-stage-${stage.id}`} className={styles.stageTitle}>
        {stage.title}
      </h3>
      <p className={styles.stageSummary}>{stage.summary}</p>

      <ul className={styles.stagePoints}>
        {stage.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>

      {stage.note && <p className={styles.stageNote}>{stage.note}</p>}
    </article>
  );
}
