'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUp, Mail } from 'lucide-react';
import { SwiftDropLogo } from '@/components/shared/SwiftDropLogo';
import styles from './LandingFooter.module.css';

const SUPPORT_EMAIL = 'support@swiftdrop.lk';

export function LandingFooter() {
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleBackToTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <>
      <footer id="support" className={styles.footer}>
        <div className={styles.inner}>
          <div className={styles.columns}>
            {/* 1. Brand */}
            <div className={styles.brandBlock}>
              <div className={styles.brandRow}>
                <SwiftDropLogo size={36} borderRadius={8} />
                <span className={styles.brandName}>SwiftDrop</span>
              </div>
              <p className={styles.tagline}>Delivering with confidence.</p>
              <p className={styles.brandDesc}>
                A unified parcel delivery and courier management platform for personal bookings,
                merchant shipments, and parcel tracking.
              </p>
            </div>

            {/* 2. Quick Links */}
            <nav aria-label="Footer quick links">
              <h2 className={styles.colHeading}>Quick Links</h2>
              <ul className={styles.linkList}>
                <li>
                  <Link href="/" className={styles.navLink}>
                    Home
                  </Link>
                </li>
                <li>
                  <a href="#services" className={styles.navLink}>
                    Services
                  </a>
                </li>
                <li>
                  <a href="#merchants" className={styles.navLink}>
                    Merchants
                  </a>
                </li>
                <li>
                  <Link href="/tracking" className={styles.navLink}>
                    Track Parcel
                  </Link>
                </li>
              </ul>
            </nav>

            {/* 3. Get in Touch + Support Message */}
            <div>
              <h2 className={styles.colHeading}>Get in Touch</h2>
              <p className={styles.supportMessage}>
                Need assistance with a parcel or merchant account? Contact our support team and we
                will be happy to help.
              </p>
              <a href={`mailto:${SUPPORT_EMAIL}`} className={styles.supportLink}>
                <Mail size={15} aria-hidden="true" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
            </div>
          </div>

          {/* 4. Bottom Bar */}
          <div className={styles.bottomBar}>
            <p className={styles.copyright}>&copy; 2026 SwiftDrop. All rights reserved.</p>
            <p className={styles.brandStatement}>
              Built for reliable parcel delivery and transparent tracking.
            </p>
          </div>
        </div>
      </footer>

      {showBackToTop && (
        <button
          type="button"
          onClick={handleBackToTop}
          className={styles.backToTop}
          aria-label="Back to top"
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
