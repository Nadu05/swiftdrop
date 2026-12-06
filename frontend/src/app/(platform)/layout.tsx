'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { DashboardTopBar } from '@/components/dashboard/DashboardTopBar';

/**
 * Layout for `(platform)` route group.
 * - For `/` (Public Landing Page), renders `{children}` full-bleed without the internal sidebar.
 * - For internal platform/admin/account routes (`/admin/**`, `/health`, `/api-tester`, `/customers`, `/profile`, `/settings/**`),
 *   renders the responsive Sidebar + DashboardTopBar + main workspace.
 */
export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (pathname === '/') {
    return <>{children}</>;
  }

  const isLightPage =
    pathname.startsWith('/settings') || pathname.startsWith('/profile');

  return (
    <div
      className="min-h-screen flex"
      style={
        isLightPage
          ? { backgroundColor: '#F5F7FC', color: '#111827' }
          : { backgroundColor: '#070d18', color: '#f1f5f9' }
      }
    >
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <div
        className="flex-1 flex flex-col min-w-0"
        style={isLightPage ? { backgroundColor: '#F5F7FC' } : undefined}
      >
        <DashboardTopBar
          portalLabel="System Administration"
          theme={isLightPage ? 'light' : 'dark'}
          onMobileMenuToggle={() => setMobileMenuOpen((v) => !v)}
        />
        <main
          className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden"
          style={isLightPage ? { backgroundColor: '#F5F7FC' } : undefined}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
