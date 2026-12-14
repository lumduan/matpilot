'use client';

import { usePathname } from 'next/navigation';
import {
  Suspense,
  lazy,
  useEffect,
  useState,
  type ComponentType,
  type LazyExoticComponent,
  type ReactNode,
} from 'react';
import { useHoldWords, useLocale } from '@/hooks/useLocale';
import { docsPath } from './pages';
import { THAI_DOCS } from './th';

/** The Thai pages, each loaded the first time it is shown. */
const THAI: Readonly<Record<string, LazyExoticComponent<ComponentType>>> = Object.fromEntries(
  Object.entries(THAI_DOCS).map(([href, load]) => [href, lazy(load)]),
);

/** Back to the heading the address names (`#…`), once the page's words have changed under it. */
function ToHeading() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}

/** Says when the Thai page is on screen. */
function Shown({ path, onShown }: { path: string; onShown: (path: string) => void }) {
  useEffect(() => onShown(path), [path, onShown]);
  return null;
}

/**
 * A Docs page in the language shown (ADR 0029 D4): one address for both languages. The site is
 * built in English, so `children` is the English page; in Thai, its Thai page from ./th/ takes its
 * place once loaded, with the same headings (and their ids), pictures and links. A page with no
 * Thai yet stays English. A Thai visitor's first view waits for the Thai page
 * (src/lib/i18n/first-paint.ts).
 */
export function DocsMain({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const path = docsPath(usePathname());
  const Thai = locale === 'th' ? THAI[path] : undefined;
  const [shown, setShown] = useState<string | null>(null);
  useHoldWords(Thai !== undefined && shown !== path);
  return (
    <main className="docs-main">
      {Thai ? (
        <Suspense key={path} fallback={children}>
          <Thai />
          <ToHeading />
          <Shown path={path} onShown={setShown} />
        </Suspense>
      ) : (
        children
      )}
    </main>
  );
}
