'use client';

import { PageLink as Link } from '@/components/PageLink';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useWords } from '@/hooks/useLocale';
import { DocsSearch } from './DocsSearch';
import { DOC_PAGES, docsPath, pageTitleKey } from './pages';

/**
 * The Docs' own menu, with their search: beside the page on a wide screen, above it on a phone,
 * where it is one row that scrolls sideways, with this page's link brought into view.
 */
export function DocsNav() {
  const words = useWords();
  const path = docsPath(usePathname());
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const row = list.current;
    const here = row?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!row || !here || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
    // Again when the words change: a language's come after the page, and no two are as long.
  }, [path, words]);
  return (
    <nav className="docs-nav" aria-label={words('nav.docs')}>
      <DocsSearch />
      <ol ref={list}>
        {DOC_PAGES.map((page) => (
          <li key={page.href}>
            <Link
              href={page.href}
              aria-current={path === page.href ? 'page' : undefined}
              data-testid={`docs-nav-${page.href.split('/').pop()}`}
            >
              {words(pageTitleKey(page))}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** "Next: …" at the end of a page, to read the Docs in order. */
export function DocsNext({ from }: { from: string }) {
  const words = useWords();
  const index = DOC_PAGES.findIndex((page) => page.href === from);
  const next = index >= 0 ? DOC_PAGES[index + 1] : undefined;
  if (!next) return null;
  return (
    <p className="docs-next">
      <Link href={next.href}>
        {`${words('docs.next')} `}
        <strong>{words(pageTitleKey(next))}</strong> <span aria-hidden="true">→</span>
      </Link>
    </p>
  );
}
