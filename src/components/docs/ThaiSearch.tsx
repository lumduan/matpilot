'use client';

import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { DocSection } from '@/lib/docs/search';
import { sectionsOfPage } from '@/lib/docs/sections';
import { THAI_DOCS } from './th';

/**
 * The Docs' sections in Thai, for the Docs search (src/hooks/useDocsSearch.ts). The site is built
 * in English, so the Thai words are not in the pages it serves: each Thai page is drawn here, away
 * from the screen, and read as the search reads a served page. `pages` gives each page's title in
 * Thai; a page with no Thai is left out, for the search to read in English.
 */
export async function readThaiDocs(
  pages: readonly { readonly href: string; readonly title: string }[],
): Promise<ReadonlyMap<string, DocSection[]>> {
  const thai = THAI_DOCS as Readonly<Record<string, (typeof THAI_DOCS)[keyof typeof THAI_DOCS]>>;
  const read = new Map<string, DocSection[]>();
  for (const page of pages) {
    const load = thai[page.href];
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
