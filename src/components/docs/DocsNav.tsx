'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { DocsSearch } from './DocsSearch';
import { DOC_PAGES } from './pages';

/**
 * The Docs' own menu, with their search: beside the page on a wide screen, above it on a phone,
 * where it is one row that scrolls sideways, with this page's link brought into view.
 */
export function DocsNav() {
  const path = (usePathname() ?? '/docs').replace(/\/$/, '') || '/docs';
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const row = list.current;
    const here = row?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!row || !here || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }, [path]);
  return (
    <nav className="docs-nav" aria-label="Docs">
      <DocsSearch />
      <ol ref={list}>
        {DOC_PAGES.map((page) => (
          <li key={page.href}>
            <Link
              href={page.href}
              aria-current={path === page.href ? 'page' : undefined}
              data-testid={`docs-nav-${page.href.split('/').pop()}`}
            >
              {page.title}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** "Next: …" at the end of a page, to read the Docs in order. */
export function DocsNext({ from }: { from: string }) {
  const index = DOC_PAGES.findIndex((page) => page.href === from);
  const next = index >= 0 ? DOC_PAGES[index + 1] : undefined;
  if (!next) return null;
  return (
    <p className="docs-next">
      <Link href={next.href}>
        Next: <strong>{next.title}</strong> <span aria-hidden="true">→</span>
      </Link>
    </p>
  );
}
