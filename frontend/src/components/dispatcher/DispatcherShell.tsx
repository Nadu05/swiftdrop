'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { DispatcherGuard } from '@/components/auth/RoleGuard';
import { useLogout } from '@/hooks/api/use-auth';
import { DashboardTopBar } from '@/components/dashboard/DashboardTopBar';
import DispatcherSidebar from './DispatcherSidebar';

const SIDEBAR_ID = 'dispatcher-sidebar';
const MAIN_ID = 'dispatcher-main';
const DESKTOP_QUERY = '(min-width: 1024px)';
const SCROLL_LOCK_CLASS = 'dispatcher-scroll-lock';
const COLLAPSE_STORAGE_KEY = 'swiftdrop_dispatcher_sidebar_collapsed';

/**
 * Client-side frame for the dispatcher area: owns the drawer open/close state
 * and desktop collapsible icon-rail state shared by the top navigation bar and sidebar.
 */
export default function DispatcherShell({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { mutate: triggerLogout } = useLogout();

  useEffect(() => {
    try {
      if (window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === 'true') {
        setIsCollapsed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  const toggleSidebar = useCallback(() => setIsSidebarOpen((open) => !open), []);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);

  const dismissSidebar = useCallback(() => {
    setIsSidebarOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  const handleLogout = useCallback(() => {
    setIsSidebarOpen(false);
    triggerLogout();
  }, [triggerLogout]);

  useEffect(() => {
    if (!isSidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismissSidebar();
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.classList.add(SCROLL_LOCK_CLASS);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove(SCROLL_LOCK_CLASS);
    };
  }, [isSidebarOpen, dismissSidebar]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsSidebarOpen(false);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return (
    <DispatcherGuard>
      <div className={`dispatcher-shell${isCollapsed ? ' dispatcher-shell--collapsed' : ''}`}>
        <a href={`#${MAIN_ID}`} className="dispatcher-skip-link">
          Skip to main content
        </a>

        <DispatcherSidebar
          id={SIDEBAR_ID}
          isOpen={isSidebarOpen}
          isCollapsed={isCollapsed}
          onToggleCollapse={toggleCollapse}
          onClose={dismissSidebar}
          onNavigate={closeSidebar}
          onLogout={handleLogout}
        />

        <div className="dispatcher-shell__body">
          {/* Compact navy mobile header (phones only), mirrors the Customer Portal's mobile bar */}
          <div className="dispatcher-mobile-topbar">
            <button
              ref={menuButtonRef}
              type="button"
              className="dispatcher-mobile-topbar__btn"
              onClick={toggleSidebar}
              aria-label="Toggle navigation menu"
              aria-controls={SIDEBAR_ID}
              aria-expanded={isSidebarOpen}
            >
              {isSidebarOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
            <div className="dispatcher-mobile-topbar__brand">
              <span className="dispatcher-mobile-topbar__name">SwiftDrop</span>
              <span className="dispatcher-mobile-topbar__subtitle">Dispatch Portal</span>
            </div>
          </div>
          <DashboardTopBar
            portalLabel="Dispatcher Command Center"
            theme="light"
            notificationsHref="/dispatcher/notifications"
          />
          <main id={MAIN_ID} className="dispatcher-shell__main" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </DispatcherGuard>
  );
}
