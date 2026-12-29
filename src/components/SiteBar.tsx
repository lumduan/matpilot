'use client';

import { usePathname } from 'next/navigation';
import { withoutLocale } from '@/lib/i18n/addresses';
import { PAGES, StudioBrand } from './StudioNav';
import { LanguageMenu } from './LanguageMenu';

/**
 * The top bar of the document pages (home, Docs, Program): the editors' bar, so the pages' links
 * stay in the same place whichever page is open. The page open is the one whose address this is.
 */
export function SiteBar() {
  const path = withoutLocale(usePathname() ?? '/');
  const current =
    PAGES.find((page) => path === page.href || path.startsWith(`${page.href}/`))?.id ?? null;
  return (
    <header className="studio-bar">
      <StudioBrand current={current} heading={false} />
      <LanguageMenu />
    </header>
  );
}
