'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocSection } from '@/lib/docs/search';
import { sectionsOfPage } from '@/lib/docs/sections';
import type { Locale } from '@/lib/i18n/locales';

export type DocsSearchState = 'idle' | 'loading' | 'ready' | 'failed';

/**
 * The Docs' sections for the Docs search (src/lib/docs/search.ts). The pages are read from this
 * site, the first time `load()` is called, so the search matches what they say now. A page that
 * cannot be read is left out; the search fails only if none can be read, and may be tried again.
 *
 * In Thai (ADR 0029), the site still serves the pages in English, so a page with a Thai version is
 * read from that version, drawn in this browser (src/components/docs/ThaiSearch.tsx); the others are
 * read as served. Another language reads the Docs again, the next time the search is used.
 */
export function useDocsSearch(
  pages: readonly { readonly href: string; readonly title: string }[],
  locale: Locale,
) {
  const [sections, setSections] = useState<DocSection[] | null>(null);
  const [state, setState] = useState<DocsSearchState>('idle');
  /** The language the sections are being read, or were read, in. */
  const started = useRef<Locale | null>(null);

  useEffect(() => {
    if (started.current === null || started.current === locale) return;
    started.current = null;
    setSections(null);
    setState('idle');
  }, [locale]);

  const load = useCallback(() => {
    if (started.current === locale) return;
    started.current = locale;
    setState('loading');
    const parser = new DOMParser();
    const own: Promise<ReadonlyMap<string, DocSection[]>> =
      locale === 'th'
        ? import('@/components/docs/ThaiSearch')
            .then((module) => module.readThaiDocs(pages))
            .catch(() => new Map())
        : Promise.resolve(new Map());
    void own
      .then((drawn) =>
        Promise.allSettled(
          pages.map(async (page) => {
            const thai = drawn.get(page.href);
            if (thai) return thai;
            const response = await fetch(page.href, { credentials: 'same-origin' });
            if (!response.ok) throw new Error(`${page.href}: HTTP ${response.status}`);
            const doc = parser.parseFromString(await response.text(), 'text/html');
            return sectionsOfPage(doc, page.href, page.title);
          }),
        ),
      )
      .then((results) => {
        // The language changed while the pages were read: they are read again when asked.
        if (started.current !== locale) return;
        const read = results.flatMap((result) =>
          result.status === 'fulfilled' ? [result.value] : [],
        );
        if (read.length === 0) {
          started.current = null;
          setState('failed');
          return;
        }
        setSections(read.flat());
        setState('ready');
      });
  }, [pages, locale]);

  return { sections, state, load };
}
