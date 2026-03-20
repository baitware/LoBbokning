import './globals.css';
import type { Metadata } from 'next';
import SiteShell from '@/components/SiteShell';
import ThemeProvider from '@/components/ThemeProvider';

export const metadata: Metadata = {
  title: 'AV Booking Console',
  description: 'Minimal OMS for AV rentals',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-gray-50 text-gray-900">
        <ThemeProvider>
          <SiteShell>{children}</SiteShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
