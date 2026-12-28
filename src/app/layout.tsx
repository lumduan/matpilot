import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { CONTENT_SECURITY_POLICY } from '@/lib/csp';
import { PROJECT_NAME, SITE_URL } from '@/lib/project';
import { PageLanguage } from '@/components/PageLanguage';
import { TOO_OLD_SCRIPT } from '@/lib/compat/too-old';
import { LOCALE_BOOT_SCRIPT } from '@/lib/i18n/first-paint';
import { THEME_BOOT_SCRIPT, THEME_COLORS } from '@/lib/theme/theme';
import './globals.css';

/** What a shared link says (LINE, Facebook, a chat), beside public/og-image.png. */
const SHARE_DESCRIPTION =
  'Code your LEGO® SPIKE Prime robot with blocks, test it on a mat in 3D, and learn one level at a time. Free, in your browser, with Pybricks on the hub.';

/**
 * The link picture (public/og-image.png). Its `v` changes with the picture, so chat apps and the
 * CDN, which keep a picture by its address, fetch the new one: v2 (2026-12-08) is square-safe.
 */
const OG_IMAGE = '/og-image.png?v=3';

export const metadata: Metadata = {
  title: PROJECT_NAME,
  description:
    'Browser-only block-based programming and control for LEGO® SPIKE Prime hubs running Pybricks firmware.',
  applicationName: PROJECT_NAME,
  // Link previews need full addresses; the picture is taken by
  // scripts/docs-pictures/readme_pictures.py --only og.
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: 'website',
    siteName: PROJECT_NAME,
    title: `${PROJECT_NAME}: code your robot, test it in 3D`,
    description: SHARE_DESCRIPTION,
    url: '/',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: 'MatPilot: code your robot, test it on a mat in 3D, and learn one level at a time.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${PROJECT_NAME}: code your robot, test it in 3D`,
    description: SHARE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  // Installing MatPilot as an app (ADR 0024). The icons are drawn by scripts/app-icons.py.
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: PROJECT_NAME, statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  // The installed app's title bar: the top bar's colour (globals.css, --surface). A theme chosen
  // in the top bar sets both to its own colour (src/lib/theme/store.ts).
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
};

/**
 * Production builds carry the Content Security Policy of src/lib/csp.ts in a meta tag: only this
 * page's own origin, plus GitHub's API and the AI helper's providers in connect-src.
 * scripts/verify-export.mjs fails the build if any other origin appears. Skipped in development,
 * where Next.js needs eval and a WebSocket for hot reloading.
 *
 * The scripts in `<head>` run before the page is first drawn. One puts the light or dark choice on
 * `<html>` (src/lib/theme/theme.ts); another, for a visitor who will see Thai, sets `<html lang>`
 * and hides the built page's English words until the Thai ones are drawn
 * (src/lib/i18n/first-paint.ts; `PageLanguage` shows them). So `<html>` may differ from the built
 * page by its `data-theme`, `lang` and `data-words-wait`. The third tells a visitor whose browser is
 * too old for the page's code (src/lib/compat/too-old.ts); in any other it does nothing.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {process.env.NODE_ENV === 'production' && (
          <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        )}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: LOCALE_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TOO_OLD_SCRIPT }} />
      </head>
      <body>
        {children}
        <PageLanguage />
      </body>
    </html>
  );
}
