'use client';

import { usePathname } from 'next/navigation';
import {
  Suspense,
  createContext,
  lazy,
  useContext,
  useEffect,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react';
import { useHoldWordsUntil, useLocale } from '@/hooks/useLocale';
import type { Locale } from '@/lib/i18n/locales';
import { currentLocale } from '@/lib/i18n/store';
import { OWN_DOCS, ownPage } from './own';
import { docsPath } from './pages';

/** The page as the site is built, for when its words in the reader's language do not come. */
const AsBuilt = createContext<ReactNode>(null);
function PageAsBuilt() {
  return useContext(AsBuilt);
}

/** The pages in each language but English, each loaded the first time it is shown. */
const PAGES = Object.fromEntries(
  Object.entries(OWN_DOCS).map(([locale, pages]) => [
    locale,
    Object.fromEntries(
      Object.entries(pages).map(([href, load]) => [
        href,
        lazy(() => load().catch(() => ({ default: PageAsBuilt }))),
      ]),
    ),
  ]),
) as Readonly<Record<Locale, Readonly<Record<string, LazyExoticComponent<ComponentType>>>>>;

// Such a visitor's page starts loading as soon as the page's scripts run, beside the site's words in
// that language (src/lib/i18n/tables.ts) and not after them. One that fails is asked for again by
// `lazy`.
if (typeof window !== 'undefined') {
  ownPage(currentLocale(), docsPath(window.location.pathname))?.().catch(() => {});
}

/** Back to the heading the address names (`#…`), once the page's words have changed under it. */
function ToHeading() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}

/** Says when the page in the reader's language is on screen. */
function Shown({ onShown }: { onShown: () => void }) {
  useEffect(onShown, [onShown]);
  return null;
}

/**
 * A Docs page in the language shown (ADR 0029 D4): one address for every language. The site is
 * built in English, so `children` is the English page; in Thai or Spanish, its page from ./th/ or
 * ./es/ takes its place once loaded, with the same headings (and their ids), pictures and links. A
 * page with no such twin yet stays English, and so does one that does not come over the line, until
 * it is opened again. That visitor's first view waits for the page (src/lib/i18n/first-paint.ts).
 */
export function DocsMain({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const path = docsPath(usePathname());
  const Own = PAGES[locale][path];
  const shown = useHoldWordsUntil(Own !== undefined, path);
  return (
    <main className="docs-main">
      {Own ? (
        <Suspense key={path} fallback={children}>
          <AsBuilt value={children}>
            <Own />
          </AsBuilt>
          <ToHeading />
          <Shown onShown={shown} />
        </Suspense>
      ) : (
        children
      )}
    </main>
  );
}
