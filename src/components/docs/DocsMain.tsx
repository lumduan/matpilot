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
import { currentLocale } from '@/lib/i18n/store';
import { docsPath } from './pages';
import { THAI_DOCS } from './th';

/** The page as the site is built, for when its Thai does not come. */
const AsBuilt = createContext<ReactNode>(null);
function PageAsBuilt() {
  return useContext(AsBuilt);
}

/** The Thai pages, each loaded the first time it is shown. */
const THAI: Readonly<Record<string, LazyExoticComponent<ComponentType>>> = Object.fromEntries(
  Object.entries(THAI_DOCS).map(([href, load]) => [
    href,
    lazy(() => load().catch(() => ({ default: PageAsBuilt }))),
  ]),
);

// A Thai visitor's page starts loading as soon as the page's scripts run, beside the site's Thai
// words (src/lib/i18n/tables.ts) and not after them. One that fails is asked for again by `lazy`.
if (typeof window !== 'undefined' && currentLocale() === 'th') {
  const pages: Readonly<Record<string, (() => Promise<unknown>) | undefined>> = THAI_DOCS;
  pages[docsPath(window.location.pathname)]?.().catch(() => {});
}

/** Back to the heading the address names (`#…`), once the page's words have changed under it. */
function ToHeading() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}

/** Says when the Thai page is on screen. */
function Shown({ onShown }: { onShown: () => void }) {
  useEffect(onShown, [onShown]);
  return null;
}

/**
 * A Docs page in the language shown (ADR 0029 D4): one address for both languages. The site is
 * built in English, so `children` is the English page; in Thai, its Thai page from ./th/ takes its
 * place once loaded, with the same headings (and their ids), pictures and links. A page with no
 * Thai yet stays English, and so does one whose Thai does not come over the line, until it is
 * opened again. In Spanish the Docs are English still, and say so (ADR 0061 D3, step 2). A Thai visitor's first view waits for the Thai page (src/lib/i18n/first-paint.ts).
 */
export function DocsMain({ children }: { children: ReactNode }) {
  const { locale, words } = useLocale();
  const path = docsPath(usePathname());
  const Thai = locale === 'th' ? THAI[path] : undefined;
  const shown = useHoldWordsUntil(Thai !== undefined, path);
  return (
    <main className="docs-main" lang={locale === 'es' ? 'en' : undefined}>
      {locale === 'es' && (
        <p className="docs-in-english" lang="es" data-testid="docs-in-english">
          {words('docs.inEnglish')}
        </p>
      )}
      {Thai ? (
        <Suspense key={path} fallback={children}>
          <AsBuilt value={children}>
            <Thai />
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
