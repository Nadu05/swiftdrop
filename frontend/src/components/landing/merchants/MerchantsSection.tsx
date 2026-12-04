'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import styles from './MerchantsSection.module.css';

const MERCHANT_BENEFITS: readonly string[] = [
  'Delivery order management.',
  'Pickup location management.',
  'Shipment status tracking.',
  'Delivery history and monitoring.',
] as const;

const ENTRANCE_TRANSITION = {
  duration: 0.45,
  ease: [0.22, 1, 0.36, 1] as const,
};

const HOVER_TRANSITION = {
  duration: 0.25,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function MerchantsSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section id="merchants" className={styles.section} aria-labelledby="merchants-heading">
      <div className={styles.inner}>
        <motion.div
          className={styles.content}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={ENTRANCE_TRANSITION}
        >
          <span className={styles.eyebrow}>FOR BUSINESSES &amp; MERCHANTS</span>
          <h2 id="merchants-heading" className={styles.heading}>
            Your business grows. We deliver.
          </h2>
          <p className={styles.description}>
            Simplify your order deliveries with SwiftDrop&apos;s merchant delivery platform.
          </p>

          <ul className={styles.benefits}>
            {MERCHANT_BENEFITS.map((benefit) => (
              <li key={benefit} className={styles.benefitItem}>
                <CheckCircle2 size={17} className={styles.benefitIcon} aria-hidden="true" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className={styles.actions}>
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              transition={HOVER_TRANSITION}
            >
              <Link href="/merchant-register" className={styles.primaryCta}>
                <span>Register Your Business</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </motion.div>
            <motion.div
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              transition={HOVER_TRANSITION}
            >
              <Link href="/login" className={styles.secondaryCta}>
                <span>Merchant Login</span>
              </Link>
            </motion.div>
          </div>
        </motion.div>

        <motion.div
          className={styles.mediaWrap}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ ...ENTRANCE_TRANSITION, delay: 0.08 }}
        >
          <motion.img
            src="/images/merchants/merchant-fulfillment.jpg"
            alt="E-commerce business owner preparing and labeling parcels for courier collection"
            className={styles.image}
            loading="lazy"
            whileHover={prefersReducedMotion ? undefined : { scale: 1.025 }}
            transition={HOVER_TRANSITION}
          />
        </motion.div>
      </div>
    </section>
  );
}
