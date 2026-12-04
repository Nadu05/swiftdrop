'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLogout } from '@/hooks/api/use-auth';
import { DashboardTopBar } from '@/components/dashboard/DashboardTopBar';
import { CustomerAIAssistant } from '@/components/customer/assistant/CustomerAIAssistant';
import CustomerSidebar from '@/components/customer/CustomerSidebar';
import '@/app/customer/customer.css';

const SIDEBAR_ID = 'customer-sidebar';
const MAIN_ID = 'customer-main';
const DESKTOP_QUERY = '(min-width: 1024px)';
const SCROLL_LOCK_CLASS = 'dispatcher-scroll-lock';

/**
 * CustomerShell layout wrapper
 *
 * Uses the same shell/drawer structure as DispatcherShell across customer pages:
 * - Customer Dashboard (/customer/dashboard)
 * - Booking Form (/book, /book/confirmation)
 * - Customer Bookings & History (/bookings, /bookings/[id], /bookings/[id]/receipt)
 * - Live Tracking (/tracking)
 * - Customer Profile (/customer/profile)
 */
export default function CustomerShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isPublicTracking = pathname === '/tracking';

  return (
    <div className="customer-app-shell">
      <CustomerSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardTopBar
          portalLabel="Customer Portal"
          theme="light"
          hideGuestSignIn={isPublicTracking}
        />
        <main className="main-content customer-main-content flex-1">
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { mutate: triggerLogout } = useLogout();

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
    <div className="customer-app-shell dispatcher-shell">
      <a href={`#${MAIN_ID}`} className="dispatcher-skip-link">
        Skip to main content
      </a>

      <CustomerSidebar
        id={SIDEBAR_ID}
        isOpen={isSidebarOpen}
        onClose={dismissSidebar}
        onNavigate={closeSidebar}
        onLogout={handleLogout}
      />

      <div className="customer-shell__body dispatcher-shell__body">
        <DashboardTopBar
          portalLabel="Customer Portal"
          theme="light"
          onMobileMenuToggle={toggleSidebar}
        />
        <main
          id={MAIN_ID}
          className="main-content customer-main-content dispatcher-shell__main"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>

      <CustomerAIAssistant />
    </div>
  );
}
