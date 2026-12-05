'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search, Store, User } from 'lucide-react';
import styles from './HeroSection.module.css';

export function HeroSection() {
  const router = useRouter();
  const [trackingNumber, setTrackingNumber] = useState('');

  const handleTrackingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = trackingNumber.trim();
    if (query) {
      router.push(`/tracking?trackingNumber=${encodeURIComponent(query)}`);
    } else {
      router.push('/tracking');
    }
  };

  return (
    <section className={styles.hero} aria-labelledby="hero-headline">
      <div className={styles.inner}>
        {/* Left Side: Headline, Supporting Copy, Login CTAs & Parcel Tracking */}
        <div className={styles.content}>
          <h1 id="hero-headline" className={styles.headline}>
            Your Parcels, Our Priority.
          </h1>
          <p className={styles.subtext}>
            From personal deliveries to business shipments, SwiftDrop makes sending and tracking
            parcels simple, convenient, and reliable.
          </p>

          <div className={styles.authActions}>
            <Link href="/register" className={styles.customerBtn}>
              <User size={17} aria-hidden="true" />
              <span>Register as a Customer</span>
            </Link>
            <Link href="/merchant-register" className={styles.merchantBtn}>
              <Store size={17} aria-hidden="true" />
              <span>Register as a Merchant</span>
            </Link>
          </div>

          <div className={styles.trackingBlock}>
            <label htmlFor="hero-tracking-input" className={styles.trackingLabel}>
              Already sent a parcel? Track it here.
            </label>
            <form onSubmit={handleTrackingSubmit} className={styles.trackingForm}>
              <div className={styles.inputWrap}>
                <Search size={16} className={styles.inputIcon} aria-hidden="true" />
                <input
                  id="hero-tracking-input"
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Enter your tracking number"
                  className={styles.trackingInput}
                />
              </div>
              <button type="submit" className={styles.trackBtn}>
                <span>Track</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        {/* Right Side: Doorstep Delivery Photograph */}
        <div className={styles.media}>
          <img
            src="/mainpage.png"
            alt="SwiftDrop courier handing a parcel to a smiling customer at their doorstep"
            className={styles.heroImage}
          />
          <div className={styles.mediaBlend} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
