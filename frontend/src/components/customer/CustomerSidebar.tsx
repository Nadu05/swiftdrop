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
import { SwiftDropLogo } from '@/components/shared/SwiftDropLogo';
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

  const NavContent = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', flex: 1 }}>
      <div>
        {/* Brand Header matching Screenshot */}
        <div style={{ padding: '0 0.5rem 2rem 0.5rem' }}>
          <Link href={dashboardHref} style={{ textDecoration: 'none' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
              }}
            >
              <SwiftDropLogo size={28} borderRadius={7} />
              <span
                style={{
                  fontSize: '1.35rem',
                  fontWeight: 700,
                  color: '#ffffff',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.2,
                }}
              >
                SwiftDrop
              </span>
            </div>
          </Link>
        </div>
  const navSections = user ? CUSTOMER_NAV_SECTIONS : GUEST_NAV_SECTIONS;

  const renderLink = ({ label, href, icon: Icon, badge }: NavItem) => {
    const isActive = href === activeHref;
    const targetHref = href === '/customer/dashboard' ? dashboardHref : href;

              return (
                <Link
                  key={item.name}
                  href={targetHref}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.7rem 0.95rem',
                    borderRadius: '10px',
                    fontSize: '0.875rem',
                    fontWeight: active ? 600 : 500,
                    color: active ? '#ffffff' : '#94a3b8',
                    background: active ? 'var(--sd-brand-primary)' : 'transparent',
                    textDecoration: 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <Icon
                      size={18}
                      color={active ? '#ffffff' : '#6b7f9e'}
                      style={{ flexShrink: 0 }}
                    />
                    <span>{item.name}</span>
                  </div>
                  {isBookingAction && (
                    <span
                      style={{
                        fontSize: '0.65rem',
                        background: 'rgba(16, 185, 129, 0.15)',
                        color: '#10b981',
                        padding: '2px 7px',
                        borderRadius: '4px',
                        fontWeight: 700,
                        letterSpacing: '0.02em',
                      }}
                    >
                      New
                    </span>
                  )}
                </Link>
              );
            })
          ) : (
            <>
              <Link
                href="/"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  padding: '0.7rem 0.95rem',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  color: '#8fa0be',
                  textDecoration: 'none',
                }}
              >
                <Home size={18} color="#6b7f9e" />
                <span>Landing Page</span>
              </Link>
              <Link
                href="/tracking"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.85rem',
                  padding: '0.7rem 0.95rem',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: '#ffffff',
                  background: 'var(--sd-brand-primary)',
                  textDecoration: 'none',
                }}
              >
                <Compass size={18} color="#ffffff" />
                <span>Track Parcel</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Customer Account / Footer Section */}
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
                gap: '0.45rem',
                padding: '0.45rem 0.75rem',
                borderRadius: '6px',
                background: 'transparent',
                border: '1px solid var(--sd-brand-border-blue)',
                color: 'var(--sd-brand-accent)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
              aria-hidden="true"
            >
              <LogOut size={14} />
              <span>{logoutMutation.isPending ? 'Signing out…' : 'Sign Out'}</span>
            </button>
          </>
        ) : (
          <Link
            href="/login"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              padding: '0.6rem',
              borderRadius: '8px',
              background: 'var(--sd-brand-primary)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <LogIn size={15} />
            <span>Sign In</span>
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
