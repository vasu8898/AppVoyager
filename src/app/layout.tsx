import type { Metadata, Viewport } from 'next';
import './globals.css';
import { bricolage, geist } from './fonts';
import { SITE } from '@/lib/constants';
import { publicEnv } from '@/lib/env';
import { SessionProvider } from '@/components/saved/session-provider';
import { AnalyticsInit } from '@/components/analytics/analytics';

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: `${SITE.name}: ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { siteName: SITE.name, type: 'website', locale: 'en' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#14213D',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${bricolage.variable}`}>
      <body className="min-h-dvh">
        <SessionProvider>
          {children}
          <AnalyticsInit />
        </SessionProvider>
      </body>
    </html>
  );
}
