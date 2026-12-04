'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Box,
  Compass,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Package,
  PlusCircle,
  User,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useCurrentUser, useLogout } from '@/hooks/api/use-auth';
import { getDashboardRouteForRole, resolvePrimaryRole } from '@/lib/auth/role-resolver';

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const CUSTOMER_NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'main',
    title: 'Main Menu',
    items: [
      { label: 'Dashboard', href: '/customer/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'deliveries',
    title: 'Delivery Services',
    items: [
      { label: 'Create Delivery', href: '/book', icon: PlusCircle, badge: 'New' },
      { label: 'My Deliveries', href: '/bookings', icon: Package },
      { label: 'Track Parcel', href: '/tracking', icon: Compass },
    ],
  },
  {
    id: 'account',
    title: 'Account',
    items: [
      { label: 'My Profile', href: '/customer/profile', icon: User },
    ],
  },
];

const GUEST_NAV_SECTIONS: readonly NavSection[] = [
  {
    id: 'guest',
    title: 'Navigation',
    items: [
      { label: 'Landing Page', href: '/', icon: Home },
      { label: 'Track Parcel', href: '/tracking', icon: Compass },
    ],
  },
];

const ALL_CUSTOMER_HREFS: readonly string[] = CUSTOMER_NAV_SECTIONS.flatMap((section) =>
  section.items.map((item) => item.href)
);

/**
 * Returns the single nav href that best matches the current path.
 * Nested routes (e.g. /bookings/123) match their parent item, and
 * the longest match wins so two unrelated items are never highlighted together.
 */
function getActiveHref(pathname: string | null, isAuthenticated: boolean): string | null {
  if (!pathname) return null;

  if (!isAuthenticated) {
    if (pathname === '/tracking' || pathname.startsWith('/tracking/')) {
      return '/tracking';
    }
    return pathname === '/' ? '/' : null;
  }

  if (pathname === '/customer' || pathname === '/customer/dashboard') {
    return '/customer/dashboard';
  }

  let match: string | null = null;
  for (const href of ALL_CUSTOMER_HREFS) {
    const isMatch = pathname === href || pathname.startsWith(`${href}/`);
    if (isMatch && (match === null || href.length > match.length)) {
      match = href;
    }
  }
  return match;
}

export interface CustomerSidebarProps {
  /** DOM id, referenced by the header's menu button via aria-controls. */
  id?: string;
  /** Whether the drawer is open (mobile / tablet only). */
  isOpen?: boolean;
  /** Dismiss the drawer (close button, overlay click). */
  onClose?: () => void;
  /** Called when a navigation link is clicked. */
  onNavigate?: () => void;
  /** Logout action. */
  onLogout?: () => void;
}

function CustomerSidebar({
  id = 'customer-sidebar',
  isOpen = false,
  onClose,
  onNavigate,
  onLogout,
}: CustomerSidebarProps) {
  const pathname = usePathname();
  useCurrentUser();
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const logoutMutation = useLogout();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const primaryRole = resolvePrimaryRole(user, activeRole);
  const dashboardHref = user ? getDashboardRouteForRole(primaryRole) : '/';
  const activeHref = useMemo(() => getActiveHref(pathname, Boolean(user)), [pathname, user]);

  const displayName = user?.fullName || 'Customer';
  const displayRole = primaryRole || user?.roles?.join(', ') || 'CUSTOMER';
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'CU';

  // Move focus into the drawer when it opens so keyboard users land inside it.
  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus();
    }
  }, [isOpen]);

  const handleClose = onClose ?? (() => {});
  const handleNavigate = onNavigate ?? (() => {});
  const handleLogout = onLogout ?? (() => logoutMutation.mutate());

  const navSections = user ? CUSTOMER_NAV_SECTIONS : GUEST_NAV_SECTIONS;

  const renderLink = ({ label, href, icon: Icon, badge }: NavItem) => {
    const isActive = href === activeHref;
    const targetHref = href === '/customer/dashboard' ? dashboardHref : href;

    return (
      <Link
        href={targetHref}
        className={`dispatcher-sidebar__link${isActive ? ' dispatcher-sidebar__link--active' : ''}`}
        aria-current={isActive ? 'page' : undefined}
        title={label}
        onClick={handleNavigate}
      >
        <Icon className="dispatcher-sidebar__icon" size={18} aria-hidden="true" />
        <span className="dispatcher-sidebar__label">{label}</span>
        {badge && <span className="customer-sidebar__badge">{badge}</span>}
      </Link>
    );
  };

  return (
    <>
      <div
        className={`dispatcher-sidebar__overlay${isOpen ? ' dispatcher-sidebar__overlay--visible' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />

      <aside
        id={id}
        className={`dispatcher-sidebar customer-sidebar${isOpen ? ' dispatcher-sidebar--open' : ''}`}
        aria-label="Customer sidebar"
      >
        <div className="dispatcher-sidebar__header">
          <Link
            href={dashboardHref}
            className="dispatcher-sidebar__brand"
            aria-label="SwiftDrop Customer Portal – go to dashboard"
            onClick={handleNavigate}
          >
            <span
              className="dispatcher-sidebar__logo"
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
                boxShadow: '0 0 16px rgba(59, 130, 246, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              aria-hidden="true"
            >
              <Box size={20} color="#ffffff" strokeWidth={2.4} />
            </span>
            <span className="dispatcher-sidebar__brand-text">
              <span className="dispatcher-sidebar__brand-name">
                Swift<span style={{ color: '#38bdf8' }}>Drop</span>
              </span>
              <span
                className="dispatcher-sidebar__brand-subtitle"
                style={{ color: '#38bdf8', fontWeight: 700 }}
              >
                CUSTOMER PORTAL
              </span>
            </span>
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            className="dispatcher-sidebar__close"
            onClick={handleClose}
            aria-label="Close navigation menu"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="dispatcher-sidebar__nav" aria-label="Customer navigation">
          {navSections.map((section) => {
            const headingId = `customer-nav-${section.id}`;
            return (
              <div key={section.id} className="dispatcher-sidebar__section">
                <h2 id={headingId} className="dispatcher-sidebar__section-title">
                  {section.title}
                </h2>
                <ul className="dispatcher-sidebar__list" aria-labelledby={headingId}>
                  {section.items.map((item) => (
                    <li key={item.href}>{renderLink(item)}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="dispatcher-sidebar__footer">
          {user ? (
            <>
              <ul className="dispatcher-sidebar__list">
                <li>
                  <button
                    type="button"
                    className="dispatcher-sidebar__link dispatcher-sidebar__link--logout"
                    onClick={handleLogout}
                    disabled={logoutMutation.isPending}
                    title="Sign Out"
                  >
                    <LogOut className="dispatcher-sidebar__icon" size={18} aria-hidden="true" />
                    <span className="dispatcher-sidebar__label">
                      {logoutMutation.isPending ? 'Signing out…' : 'Sign Out'}
                    </span>
                  </button>
                </li>
              </ul>

              <div className="dispatcher-sidebar__profile">
                <div className="dispatcher-sidebar__profile-avatar" aria-hidden="true">
                  {initials}
                </div>
                <div className="dispatcher-sidebar__profile-info">
                  <span className="dispatcher-sidebar__profile-name">{displayName}</span>
                  <span className="dispatcher-sidebar__profile-role">{displayRole}</span>
                </div>
              </div>
            </>
          ) : (
            <ul className="dispatcher-sidebar__list">
              <li>
                <Link
                  href="/login"
                  className="dispatcher-sidebar__link dispatcher-sidebar__link--active"
                  title="Sign In"
                  onClick={handleNavigate}
                >
                  <LogIn className="dispatcher-sidebar__icon" size={18} aria-hidden="true" />
                  <span className="dispatcher-sidebar__label">Sign In</span>
                </Link>
              </li>
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}

export default memo(CustomerSidebar);
