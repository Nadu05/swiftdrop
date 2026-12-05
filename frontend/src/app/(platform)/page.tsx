'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Truck,
  Clock,
  Building2,
  Search,
  ShieldCheck,
  Store,
  MapPin,
  ArrowRight,
  CheckCircle2,
  PhoneCall,
  Mail,
  Globe,
  Menu,
  X,
} from 'lucide-react';
import { useCurrentUser } from '@/hooks/api/use-auth';
import { useAuthStore } from '@/store/auth.store';
import { resolveDashboardRoute } from '@/lib/auth/role-resolver';
import { HowItWorksSection } from '@/components/landing/how-it-works/HowItWorksSection';
import { OurServicesSection } from '@/components/landing/services/OurServicesSection';
import { MerchantsSection } from '@/components/landing/merchants/MerchantsSection';
import { ServiceCoverageSection } from '@/components/landing/coverage/ServiceCoverageSection';
import { SwiftDropLogo } from '@/components/shared/SwiftDropLogo';
import { LandingFooter } from '@/components/landing/footer/LandingFooter';
import { HeroSection } from '@/components/landing/hero/HeroSection';

export default function SwiftDropLandingPage() {
  const router = useRouter();
  const { data: currentUser, isLoading } = useCurrentUser();
  const storedUser = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  const activeUser = currentUser || storedUser;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auto-redirect authenticated users to their authoritative dashboard
  useEffect(() => {
    if (isInitialized && !isLoading && activeUser) {
      const targetDashboard = resolveDashboardRoute(activeUser, activeRole);
      router.replace(targetDashboard);
    }
  }, [isInitialized, isLoading, activeUser, activeRole, router]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#07101e', color: '#f8fafc', fontFamily: "'Plus Jakarta Sans', -apple-system, sans-serif", overflowX: 'clip' }}>
      {/* ─── Top Navigation Bar ────────────────────────────────────────────── */}
      <header className="landing-header" style={headerStyle}>
        <div style={headerContainerStyle}>
          {/* Logo & Brand */}
          <Link href="/" style={logoLinkStyle}>
            <SwiftDropLogo size={36} borderRadius={8} />
            <span style={logoTextStyle}>SwiftDrop</span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="landing-desktop-nav" style={desktopNavStyle}>
            <a href="#services" style={navLinkStyle}>Services</a>
            <a href="#how-it-works" style={navLinkStyle}>How It Works</a>
            <a href="#branches" style={navLinkStyle}>Branches</a>
            <a href="#merchants" style={navLinkStyle}>Merchants</a>
          </nav>

          {/* Action Buttons */}
          <div className="landing-auth-actions" style={authButtonsContainerStyle}>
            <Link href="/register" style={registerBtnStyle}>
              Register
            </Link>
            <Link href="/login" style={loginBtnStyle}>
              Log In
            </Link>
          </div>

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            className="landing-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="landing-mobile-dropdown" style={mobileDropdownStyle}>
            <a href="#services" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>Services</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>How It Works</a>
            <a href="#branches" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>Branches</a>
            <a href="#merchants" onClick={() => setMobileMenuOpen(false)} style={mobileNavLinkStyle}>Merchants</a>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Link href="/register" onClick={() => setMobileMenuOpen(false)} style={{ ...registerBtnStyle, flex: 1, textAlign: 'center' }}>
                Register
              </Link>
              <Link href="/login" onClick={() => setMobileMenuOpen(false)} style={{ ...loginBtnStyle, flex: 1, textAlign: 'center' }}>
                Log In
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ─── Hero Section with Doorstep Delivery Background ───────────────── */}
      <HeroSection />

      {/* ─── Services Overview Section ────────────────────────────────────── */}
      <OurServicesSection />

      {/* ─── How It Works (Scroll-Driven Delivery Journey) ───────────────── */}
      <HowItWorksSection />

      {/* ─── Branches & Coverage Section ─────────────────────────────────── */}
      <ServiceCoverageSection />

      {/* ─── Merchants & Business Onboarding Section ─────────────────────── */}
      <MerchantsSection />

      {/* ─── Footer ───────────────────────────────────────────────────────── */}
      <LandingFooter />

      <style jsx>{`
        .landing-mobile-toggle {
          display: none;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border-radius: 8px;
          background: transparent;
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #ffffff;
          cursor: pointer;
          flex-shrink: 0;
        }

        .landing-mobile-dropdown {
          display: none;
        }

        @media (max-width: 860px) {
          .landing-header {
            padding: 0.75rem 1rem !important;
          }

          .landing-desktop-nav,
          .landing-auth-actions {
            display: none !important;
          }

          .landing-mobile-toggle {
            display: inline-flex;
          }

          .landing-mobile-dropdown {
            display: flex !important;
            margin-top: 0.75rem;
          }
        }
      `}</style>
    </div>
  );
}

// ─── Inline Style Standards for Landing Page (Image 1 Exact Replication) ───────

const headerStyle: React.CSSProperties = {
  backgroundColor: '#07101e',
  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  position: 'sticky',
  top: 0,
  zIndex: 50,
  padding: '0.75rem 1.5rem',
};

const headerContainerStyle: React.CSSProperties = {
  maxWidth: '1280px',
  margin: '0 auto',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const logoLinkStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.65rem',
  textDecoration: 'none',
};

const logoBoxStyle: React.CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: '8px',
  backgroundColor: '#1d68ed',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const logoTextStyle: React.CSSProperties = {
  fontSize: '1.35rem',
  fontWeight: 800,
  color: '#ffffff',
  letterSpacing: '-0.02em',
};

const desktopNavStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '2rem',
};

const navLinkStyle: React.CSSProperties = {
  color: '#e2e8f0',
  textDecoration: 'none',
  fontSize: '0.875rem',
  fontWeight: 500,
  transition: 'color 0.15s ease',
};

const authButtonsContainerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.85rem',
};

const registerBtnStyle: React.CSSProperties = {
  padding: '0.5rem 1.25rem',
  fontSize: '0.875rem',
  fontWeight: 600,
  color: '#ffffff',
  backgroundColor: 'transparent',
  border: '1.5px solid rgba(255, 255, 255, 0.75)',
  borderRadius: '8px',
  textDecoration: 'none',
  transition: 'all 0.15s ease',
};

const loginBtnStyle: React.CSSProperties = {
  padding: '0.5rem 1.25rem',
  fontSize: '0.875rem',
  fontWeight: 600,
  color: '#ffffff',
  backgroundColor: '#1d68ed',
  border: 'none',
  borderRadius: '8px',
  textDecoration: 'none',
  boxShadow: '0 2px 8px rgba(29, 104, 237, 0.4)',
  transition: 'all 0.15s ease',
};

const mobileMenuToggleStyle: React.CSSProperties = {
  display: 'none',
  background: 'none',
  border: 'none',
  color: '#ffffff',
  cursor: 'pointer',
};

const mobileDropdownStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1rem',
  padding: '1rem 0',
  borderTop: '1px solid rgba(255,255,255,0.08)',
};

const mobileNavLinkStyle: React.CSSProperties = {
  color: '#cbd5e1',
  textDecoration: 'none',
  fontSize: '0.95rem',
  fontWeight: 500,
};

const heroSectionStyle: React.CSSProperties = {
  position: 'relative',
  minHeight: '85vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundImage: "url('/landing-hero.jpg')",
  backgroundSize: 'cover',
  backgroundPosition: 'center center',
  backgroundRepeat: 'no-repeat',
  padding: '4rem 1.5rem',
  overflow: 'hidden',
};

const heroOverlayStyle: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: 'radial-gradient(circle at center, rgba(7, 16, 30, 0.45) 0%, rgba(7, 16, 30, 0.75) 100%)',
};

const heroContentContainerStyle: React.CSSProperties = {
  position: 'relative',
  zIndex: 10,
  maxWidth: '720px',
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
};

const heroHeadlineStyle: React.CSSProperties = {
  fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
  fontWeight: 800,
  color: '#ffffff',
  lineHeight: 1.15,
  letterSpacing: '-0.025em',
  margin: '0 0 2rem 0',
  textShadow: '0 4px 16px rgba(0, 0, 0, 0.6)',
};

const cardsRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  gap: '1.25rem',
  flexWrap: 'wrap',
  marginBottom: '2rem',
  width: '100%',
};

const cardDarkStyle: React.CSSProperties = {
  width: '135px',
  height: '125px',
  backgroundColor: 'rgba(15, 28, 52, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.15)',
  borderRadius: '16px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
};

const cardBlueStyle: React.CSSProperties = {
  width: '135px',
  height: '125px',
  backgroundColor: '#1d68ed',
  borderRadius: '16px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  boxShadow: '0 8px 24px rgba(29, 104, 237, 0.45)',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
};

const cardWhiteStyle: React.CSSProperties = {
  width: '135px',
  height: '125px',
  backgroundColor: '#ffffff',
  borderRadius: '16px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease',
};

const cardIconWrapperStyle: React.CSSProperties = {
  marginBottom: '0.65rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const cardTextWhiteStyle: React.CSSProperties = {
  fontSize: '0.85rem',
  fontWeight: 700,
  color: '#ffffff',
  textAlign: 'center',
  lineHeight: 1.25,
};

const cardTextDarkStyle: React.CSSProperties = {
  fontSize: '0.85rem',
  fontWeight: 700,
  color: '#0f172a',
  textAlign: 'center',
  lineHeight: 1.25,
};

const trackingFormStyle: React.CSSProperties = {
  maxWidth: '560px',
  width: '100%',
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  boxShadow: '0 12px 36px rgba(0, 0, 0, 0.35)',
  display: 'flex',
  padding: '5px 6px 5px 16px',
  boxSizing: 'border-box',
  alignItems: 'center',
};

const trackingInputStyle: React.CSSProperties = {
  flex: 1,
  border: 'none',
  outline: 'none',
  fontSize: '0.9rem',
  color: '#0f172a',
  padding: '0.5rem 0',
  backgroundColor: 'transparent',
};

const trackingSubmitBtnStyle: React.CSSProperties = {
  backgroundColor: '#1d68ed',
  color: '#ffffff',
  fontWeight: 700,
  fontSize: '0.8rem',
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  border: 'none',
  borderRadius: '8px',
  padding: '0.75rem 1.4rem',
  cursor: 'pointer',
  transition: 'background-color 0.15s ease',
};

const sectionContainerStyle: React.CSSProperties = {
  maxWidth: '1280px',
  margin: '0 auto',
  padding: '5rem 1.5rem',
  width: '100%',
  boxSizing: 'border-box',
};

const sectionBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  fontSize: '0.75rem',
  fontWeight: 700,
  letterSpacing: '0.08em',
  color: '#38bdf8',
  backgroundColor: 'rgba(56, 189, 248, 0.1)',
  border: '1px solid rgba(56, 189, 248, 0.2)',
  padding: '0.25rem 0.75rem',
  borderRadius: '9999px',
  marginBottom: '0.75rem',
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: '2.2rem',
  fontWeight: 800,
  color: '#ffffff',
  margin: '0 0 0.75rem 0',
  letterSpacing: '-0.02em',
};

const sectionSubtitleStyle: React.CSSProperties = {
  fontSize: '1rem',
  color: '#94a3b8',
  maxWidth: '640px',
  margin: '0 auto',
  lineHeight: 1.5,
};

const servicesGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
  gap: '1.5rem',
};

const serviceCardStyle: React.CSSProperties = {
  backgroundColor: '#0c1a30',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '16px',
  padding: '2rem 1.5rem',
};

const serviceIconCircleStyle = (color: string): React.CSSProperties => ({
  width: '46px',
  height: '46px',
  borderRadius: '12px',
  backgroundColor: color,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: '1.25rem',
});

const serviceCardTitleStyle: React.CSSProperties = {
  fontSize: '1.15rem',
  fontWeight: 700,
  color: '#ffffff',
  margin: '0 0 0.5rem 0',
};

const serviceCardDescStyle: React.CSSProperties = {
  fontSize: '0.85rem',
  color: '#94a3b8',
  lineHeight: 1.5,
  margin: 0,
};

const branchesGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
  gap: '1.25rem',
};

const branchCardStyle: React.CSSProperties = {
  backgroundColor: '#07101e',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '12px',
  padding: '1.5rem',
};

const branchCodeBadgeStyle: React.CSSProperties = {
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#38bdf8',
  backgroundColor: 'rgba(56, 189, 248, 0.1)',
  padding: '0.2rem 0.5rem',
  borderRadius: '6px',
};

const footerStyle: React.CSSProperties = {
  backgroundColor: '#050c18',
  borderTop: '1px solid rgba(255, 255, 255, 0.08)',
  padding: '2rem 1.5rem',
};

const footerContainerStyle: React.CSSProperties = {
  maxWidth: '1280px',
  margin: '0 auto',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1rem',
};

const footerLinkStyle: React.CSSProperties = {
  color: '#94a3b8',
  textDecoration: 'none',
};
