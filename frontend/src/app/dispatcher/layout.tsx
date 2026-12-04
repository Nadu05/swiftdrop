import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import DispatcherShell from '@/components/dispatcher/DispatcherShell';
import '@/components/dispatcher/dispatcher-ui.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dispatcher-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Dispatch Management — SwiftDrop',
};

export default function DispatcherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={inter.variable}>
      <DispatcherShell>{children}</DispatcherShell>
    </div>
  );
}
