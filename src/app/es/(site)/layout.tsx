import type { ReactNode } from 'react';
import SiteLayout from '@/app/(site)/layout';

/** The document pages in Spanish: the bar and the footer of the English ones. */
export default function SpanishSiteLayout({ children }: { children: ReactNode }) {
  return <SiteLayout>{children}</SiteLayout>;
}
