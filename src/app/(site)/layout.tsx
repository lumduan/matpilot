import type { ReactNode } from 'react';
import { SiteBar } from '@/components/SiteBar';
import { SiteFooter } from '@/components/SiteFooter';

/** Document pages (home, Docs, Program): the pages' top bar, the page, the footer. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteBar />
      {children}
      <SiteFooter />
    </>
  );
}
