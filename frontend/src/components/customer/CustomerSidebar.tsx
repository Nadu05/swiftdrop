'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutGrid,
  PlusCircle,
  Package,
  Compass,
  User,
  Menu,
  X,
  LogOut,
  LogIn,
  Home,
  Bell,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth.store';
import { SwiftDropLogo } from '@/components/shared/SwiftDropLogo';
import { useCurrentUser, useLogout } from '@/hooks/api/use-auth';
import { getDashboardRouteForRole, resolvePrimaryRole } from '@/lib/auth/role-resolver';
import { notificationsApi, type NotificationItemDto } from '@/api/services/notifications.api';

const customerNavItems = [
  { name: 'Dashboard', href: '/customer/dashboard', icon: LayoutGrid },
  { name: 'Create Delivery', href: '/book', icon: PlusCircle },
  { name: 'My Bookings', href: '/bookings', icon: Package },
  { name: 'Track Parcel', href: '/tracking', icon: Compass },
  { name: 'Notifications', href: '/customer/notifications', icon: Bell },
  { name: 'My Profile', href: '/customer/profile', icon: User },
];

/**
 * Customer sidebar.
 * Visual styling mirrors the Head Office (Organization) sidebar (.org-sidebar in globals.css):
 * navy #142947 surface, slate link text, translucent blue active pill with a left accent bar.
 */
export default function CustomerSidebar() {
  const pathname = usePathname() || '';
  useCurrentUser();
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const logoutMutation = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Same query as the top bar bell, so the unread badge stays in step with it.
  const { data: notifications = [] } = useQuery<NotificationItemDto[]>({
    queryKey: ['notifications', 'me', user?.userId],
    queryFn: () => notificationsApi.getMyNotifications(),
    enabled: !!user?.userId,
    staleTime: 45_000,
    retry: false,
  });
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  const primaryRole = resolvePrimaryRole(user, activeRole);
  const dashboardHref = user ? getDashboardRouteForRole(primaryRole) : '/';

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const isItemActive = (href: string) => {
    if (href === '/customer/dashboard') {
      return pathname === '/customer/dashboard' || pathname === '/customer';
    }
    if (href === '/book') {
      return pathname === '/book' || pathname.startsWith('/book/');
    }
    if (href === '/bookings') {
      return pathname.startsWith('/bookings');
    }
    if (href === '/tracking') {
      return pathname.startsWith('/tracking');
    }
    if (href === '/customer/notifications') {
      return pathname.startsWith('/customer/notifications');
    }
    if (href === '/customer/profile') {
      return pathname === '/customer/profile';
    }
    return false;
  };

  const NavContent = (
    <div className="cust-sb__inner">
      <div>
        {/* Brand Header (matches Head Office sidebar brand) */}
        <div className="cust-sb__header">
          <Link href={dashboardHref} className="cust-sb__brand">
            <SwiftDropLogo size={38} borderRadius={10} />
            <span className="cust-sb__brand-text">
              <span className="cust-sb__brand-name">SwiftDrop</span>
              <span className="cust-sb__brand-subtitle">Customer Portal</span>
            </span>
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="cust-sb__nav">
          {user ? (
            customerNavItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.href);
              const targetHref =
                item.href === '/customer/dashboard' ? dashboardHref : item.href;

              return (
                <Link
                  key={item.name}
                  href={targetHref}
                  className={`cust-sb__link${active ? ' cust-sb__link--active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="cust-sb__icon" size={17} aria-hidden="true" />
                  <span className="cust-sb__label">{item.name}</span>
                  {item.href === '/customer/notifications' && unreadCount > 0 && (
                    <span className="cust-sb__badge" aria-label={`${unreadCount} unread`}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })
          ) : (
            <>
              <Link href="/" className="cust-sb__link">
                <Home className="cust-sb__icon" size={17} aria-hidden="true" />
                <span className="cust-sb__label">Landing Page</span>
              </Link>
              <Link href="/tracking" className="cust-sb__link cust-sb__link--active">
                <Compass className="cust-sb__icon" size={17} aria-hidden="true" />
                <span className="cust-sb__label">Track Parcel</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Footer (matches Head Office sidebar footer) */}
      <div className="cust-sb__footer">
        {user ? (
          <>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="cust-sb__link cust-sb__link--logout"
            >
              <LogOut className="cust-sb__icon" size={17} aria-hidden="true" />
              <span className="cust-sb__label">
                {logoutMutation.isPending ? 'Logging out…' : 'Log out'}
              </span>
            </button>

            <Link href="/customer/profile" className="cust-sb__signed-in">
              <span className="cust-sb__status-dot" aria-hidden="true" />
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.25 }}>
                <span
                  style={{
                    color: '#e2e8f0',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user.fullName || 'Nimal Perera (Custo...'}
                </span>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                  Role: {primaryRole || 'UNRESOLVED'}
                </span>
              </div>
            </Link>
          </>
        ) : (
          <Link href="/login" className="cust-sb__signin">
            <LogIn size={15} />
            <span>Sign In</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="customer-mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Navigation Menu"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ffffff',
              cursor: 'pointer',
              padding: '0.25rem',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.025em' }}>
              SwiftDrop
            </div>
            <div
              style={{
                fontSize: '0.62rem',
                color: '#64748b',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              Customer Portal
            </div>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="customer-drawer-backdrop"
        />
      )}

      <aside className={`customer-sidebar-root ${mobileOpen ? 'open' : ''}`}>
        {NavContent}
      </aside>

      <style jsx global>{`
        /* ---- Customer sidebar: same tokens as Head Office .org-sidebar ---- */
        .customer-sidebar-root {
          width: 248px;
          min-width: 248px;
          background: #142947;
          border-right: 1px solid #1e375d;
          color: #cbd5e1;
          position: sticky;
          top: 0;
          align-self: flex-start;
          height: 100vh;
          height: 100dvh;
          font-family: '42dot Sans', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .cust-sb__inner {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          height: 100%;
          min-height: 0;
        }

        .cust-sb__header {
          padding: 1.5rem 1.35rem 1.15rem;
        }

        .cust-sb__brand {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          text-decoration: none;
          color: #ffffff;
          border-radius: 8px;
        }

        .cust-sb__brand-text {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          min-width: 0;
        }

        .cust-sb__brand-name {
          font-size: 1.35rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          color: #f8fafc;
          line-height: 1.15;
        }

        .cust-sb__brand-subtitle {
          font-size: 0.6875rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #64748b;
        }

        .cust-sb__nav {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          padding: 0.5rem 0.85rem 1rem;
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
        }

        .cust-sb__link {
          position: relative;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          width: 100%;
          padding: 0.62rem 0.85rem;
          border-radius: 8px;
          color: #94a3b8;
          font-size: 0.875rem;
          font-weight: 500;
          font-family: inherit;
          text-decoration: none;
          transition: background-color 0.15s ease, color 0.15s ease;
        }

        .cust-sb__icon {
          flex-shrink: 0;
          color: #64748b;
          transition: color 0.15s ease;
        }

        .cust-sb__label {
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .cust-sb__badge {
          margin-left: auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 22px;
          height: 20px;
          padding: 0 0.4rem;
          border-radius: 9999px;
          background: #2963f0;
          color: #ffffff;
          font-size: 0.7rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .cust-sb__link:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #f8fafc;
        }

        .cust-sb__link:hover .cust-sb__icon {
          color: #cbd5e1;
        }

        .cust-sb__link--active,
        .cust-sb__link--active:hover {
          background: rgba(41, 99, 240, 0.24);
          color: #ffffff;
          font-weight: 600;
        }

        .cust-sb__link--active .cust-sb__icon,
        .cust-sb__link--active:hover .cust-sb__icon {
          color: #60a5fa;
        }

        .cust-sb__link--active::before {
          content: '';
          position: absolute;
          top: 7px;
          bottom: 7px;
          left: 0;
          width: 3px;
          border-radius: 0 3px 3px 0;
          background: #3b82f6;
        }

        .cust-sb__link--logout {
          border: none;
          background: rgba(239, 68, 68, 0.12);
          cursor: pointer;
          text-align: left;
          margin-bottom: 0.85rem;
          color: #f87171;
        }

        .cust-sb__link--logout .cust-sb__icon {
          color: #f87171;
        }

        .cust-sb__link--logout:hover:not(:disabled) {
          background: rgba(239, 68, 68, 0.2);
          color: #fca5a5;
        }

        .cust-sb__link--logout:hover:not(:disabled) .cust-sb__icon {
          color: #fca5a5;
        }

        .cust-sb__link--logout:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .cust-sb__footer {
          margin-top: auto;
          padding: 1rem 1.35rem 1.25rem;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
        }

        .cust-sb__signed-in {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.75rem;
          font-weight: 500;
          color: #64748b;
          text-decoration: none;
        }

        .cust-sb__status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #22c55e;
          flex-shrink: 0;
        }

        .cust-sb__signin {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.6rem;
          border-radius: 8px;
          background: #2963f0;
          color: #ffffff;
          font-size: 0.8rem;
          font-weight: 600;
          text-decoration: none;
        }

        .cust-sb__link:focus-visible,
        .cust-sb__brand:focus-visible,
        .cust-sb__signed-in:focus-visible {
          outline: none;
          box-shadow: 0 0 0 3px rgba(41, 99, 240, 0.3);
        }

        .customer-mobile-topbar {
          display: none;
          align-items: center;
          justify-content: space-between;
          padding: 0.85rem 1.25rem;
          background: #142947;
          border-bottom: 1px solid #1e375d;
          position: sticky;
          top: 0;
          z-index: 50;
        }

        @media (max-width: 768px) {
          .customer-mobile-topbar {
            display: flex;
          }

          .customer-sidebar-root {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            z-index: 100;
            transform: translateX(-100%);
            transition: transform 0.25s ease-in-out;
            box-shadow: 0 0 24px rgba(0, 0, 0, 0.6);
          }

          .customer-sidebar-root.open {
            transform: translateX(0);
          }

          .customer-drawer-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.65);
            backdrop-filter: blur(2px);
            z-index: 90;
          }
        }
      `}</style>
    </>
  );
}
