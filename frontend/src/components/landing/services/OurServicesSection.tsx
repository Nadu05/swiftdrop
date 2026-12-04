'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import styles from './OurServicesSection.module.css';

interface ServiceItem {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
}

const SERVICES: readonly ServiceItem[] = [
  {
    id: 'personal-delivery',
    title: 'Personal Delivery',
    description: 'Send parcels with easy booking and tracking.',
    ctaLabel: 'Book a Delivery',
    href: '/login',
    imageSrc: '/images/services/personal-delivery.jpg',
    imageAlt: 'Courier handing a cardboard parcel to a customer at a residential doorstep',
  },
  {
    id: 'merchant-shipping',
    title: 'Merchant Shipping',
    description: 'Manage business orders and customer deliveries.',
    ctaLabel: 'For Businesses',
    href: '#merchants',
    imageSrc: '/images/services/merchant-shipping.jpg',
    imageAlt: 'Small-business packing station with stacked kraft parcels ready for dispatch',
  },
  {
    id: 'parcel-tracking',
    title: 'Parcel Tracking',
    description: 'Follow parcel progress and delivery updates.',
    ctaLabel: 'Track a Parcel',
    href: '/tracking',
    imageSrc: '/images/services/parcel-tracking.jpg',
    imageAlt: 'Person checking parcel delivery status on a smartphone next to a taped parcel',
  },
] as const;

const CARD_TRANSITION = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function OurServicesSection() {
  const prefersReducedMotion = useReducedMotion();

  const cardVariants = prefersReducedMotion
    ? undefined
    : {
        rest: { y: 0 },
        hover: { y: -4 },
      };

  const imageVariants = prefersReducedMotion
    ? undefined
    : {
        rest: { scale: 1 },
        hover: { scale: 1.04 },
      };

  const arrowVariants = prefersReducedMotion
    ? undefined
    : {
        rest: { x: 0 },
        hover: { x: 3 },
      };

  return (
    <section id="services" className={styles.section} aria-labelledby="our-services-heading">
      <div className={styles.inner}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>OUR SERVICES</span>
          <h2 id="our-services-heading" className={styles.heading}>
            Delivery solutions for everyone.
          </h2>
          <p className={styles.description}>
            From personal parcels to business shipments, we make delivery management simple.
          </p>
        </header>

        <div className={styles.grid}>
          {SERVICES.map((service) => (
            <motion.article
              key={service.id}
              className={styles.card}
              initial="rest"
              animate="rest"
              whileHover="hover"
              variants={cardVariants}
              transition={CARD_TRANSITION}
            >
              <div className={styles.imageWrap}>
                <motion.img
                  src={service.imageSrc}
                  alt={service.imageAlt}
                  className={styles.image}
                  loading="lazy"
                  variants={imageVariants}
                  transition={CARD_TRANSITION}
                />
              </div>

              <div className={styles.body}>
                <h3 className={styles.cardTitle}>{service.title}</h3>
                <p className={styles.cardDesc}>{service.description}</p>
                <Link href={service.href} className={styles.cta}>
                  <span>{service.ctaLabel}</span>
                  <motion.span
                    className={styles.ctaIcon}
                    aria-hidden="true"
                    variants={arrowVariants}
                    transition={CARD_TRANSITION}
                  >
                    <ArrowRight size={15} />
                  </motion.span>
                </Link>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
