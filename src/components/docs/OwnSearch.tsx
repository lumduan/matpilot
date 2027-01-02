'use client';

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { DocSection } from '@/lib/docs/search';
import { sectionsOfPage } from '@/lib/docs/sections';
import type { Locale } from '@/lib/i18n/locales';
import { ownPage } from './own';

/**
 * The Docs' sections in Thai or Spanish, for the Docs search (src/hooks/useDocsSearch.ts). The site
 * is built in English, so those words are not in the pages it serves: each page is drawn here, away
 * from the screen, and read as the search reads a served page. `pages` gives each page's title in
 * the language; a page with no twin in it is left out, for the search to read in English.
 */
export async function readOwnDocs(
  locale: Locale,
  pages: readonly { readonly href: string; readonly title: string }[],
): Promise<ReadonlyMap<string, DocSection[]>> {
  const read = new Map<string, DocSection[]>();
  for (const page of pages) {
    const load = ownPage(locale, page.href);
    if (!load) continue;
    const { default: Page } = await load();
    const host = document.createElement('div');
    const root = createRoot(host);
    flushSync(() =>
      root.render(
        <div className="docs-main">
          <Page />
        </div>,
      ),
    );
    read.set(page.href, sectionsOfPage(host, page.href, page.title));
    root.unmount();
  }
  return read;
}
