import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CONTENT_SECURITY_POLICY } from '@/lib/csp';
import { PROJECT_NAME } from '@/lib/project';
import './globals.css';

export const metadata: Metadata = {
  title: PROJECT_NAME,
  description:
    'Browser-only block-based programming and control for LEGO® SPIKE Prime hubs running Pybricks firmware.',
  applicationName: PROJECT_NAME,
  // Installing MatPilot as an app (ADR 0024). The icons are drawn by scripts/app-icons.py.
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: PROJECT_NAME, statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  // The installed app's title bar: the top bar's colour (globals.css, --surface).
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1f25' },
  ],
};

/**
 * Production builds carry the Content Security Policy of src/lib/csp.ts in a meta tag: only this
 * page's own origin, plus GitHub's API and the AI helper's providers in connect-src.
 * scripts/verify-export.mjs fails the build if any other origin appears. Skipped in development,
 * where Next.js needs eval and a WebSocket for hot reloading.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {process.env.NODE_ENV === 'production' && (
          <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        )}
      </head>
      <body>{children}</body>
    </html>
  );
}
