'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DocSection } from '@/lib/docs/search';
import { sectionsOfPage } from '@/lib/docs/sections';
import type { Locale } from '@/lib/i18n/locales';
import { useLocale } from './useLocale';

export type DocsSearchState = 'idle' | 'loading' | 'ready' | 'failed';

/**
 * The Docs' sections for the Docs search (src/lib/docs/search.ts). The pages are read from this
 * site, the first time `load()` is called, so the search matches what they say now. A page that
 * cannot be read is left out; the search fails only if none can be read, and may be tried again.
 *
 * In Thai (ADR 0029) and Spanish, the site still serves the pages in English, so a page with a twin
 * in that language is read from it, drawn in this browser (src/components/docs/OwnSearch.tsx); the others are
 * read as served. Another language reads the Docs again, the next time the search is used.
 */
export function useDocsSearch(
  pages: readonly { readonly href: string; readonly title: string }[],
  locale: Locale,
) {
  const [sections, setSections] = useState<DocSection[] | null>(null);
  const [state, setState] = useState<DocsSearchState>('idle');
  // The pages in Thai and in Spanish name the blocks as the blocks are shown (src/lib/i18n/block-words.ts), so
  // they are read again when the blocks' language changes too.
  const { translated } = useLocale();
  const reading = locale === 'en' ? locale : `${locale} ${translated ? 'translated' : 'english'}`;
  /** The language (and blocks' language) the sections are being read, or were read, in. */
  const started = useRef<string | null>(null);

  useEffect(() => {
    if (started.current === null || started.current === reading) return;
    started.current = null;
    setSections(null);
    setState('idle');
  }, [reading]);

  const load = useCallback(() => {
    if (started.current === reading) return;
    started.current = reading;
    setState('loading');
    const parser = new DOMParser();
    const own: Promise<ReadonlyMap<string, DocSection[]>> =
      locale !== 'en'
        ? import('@/components/docs/OwnSearch')
            .then((module) => module.readOwnDocs(locale, pages))
            .catch(() => new Map())
        : Promise.resolve(new Map());
    void own
      .then((drawn) =>
        Promise.allSettled(
          pages.map(async (page) => {
            const twin = drawn.get(page.href);
            if (twin) return twin;
            const response = await fetch(page.href, { credentials: 'same-origin' });
            if (!response.ok) throw new Error(`${page.href}: HTTP ${response.status}`);
            const doc = parser.parseFromString(await response.text(), 'text/html');
            return sectionsOfPage(doc, page.href, page.title);
          }),
        ),
      )
      .then((results) => {
        // The language changed while the pages were read: they are read again when asked.
        if (started.current !== reading) return;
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
  }, [pages, locale, reading]);

  return { sections, state, load };
}
