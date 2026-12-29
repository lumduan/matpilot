'use client';

import { PageLink as Link } from '@/components/PageLink';
import { useMemo, useState } from 'react';
import { useDocsSearch } from '@/hooks/useDocsSearch';
import { useLocale } from '@/hooks/useLocale';
import { searchDocs } from '@/lib/docs/search';
import { DOC_PAGES, pageTitleKey } from './pages';

/**
 * The Docs' search box, at the top of their menu: every page, every section, every block. In Thai
 * it searches the Thai pages (ADR 0029), and the pages with no Thai yet in English.
 */
export function DocsSearch() {
  const { locale, words } = useLocale();
  const pages = useMemo(
    () => DOC_PAGES.map((page) => ({ href: page.href, title: words(pageTitleKey(page)) })),
    [words],
  );
  const { sections, state, load } = useDocsSearch(pages, locale);
  const [query, setQuery] = useState('');
  const hits = useMemo(() => (sections ? searchDocs(query, sections) : []), [query, sections]);
  const open = query.trim() !== '';

  return (
    <div className="docs-search" role="search">
      <input
        type="search"
        placeholder={words('docs.search')}
        aria-label={words('docs.search')}
        value={query}
        onFocus={load}
        onChange={(event) => {
          load();
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setQuery('');
        }}
        data-testid="docs-search"
      />
      {open && (
        <div className="docs-search-results" data-testid="docs-search-results" aria-live="polite">
          {state === 'loading' && <p className="docs-search-note">{words('docs.searchLoading')}</p>}
          {state === 'failed' && <p className="docs-search-note">{words('docs.searchFailed')}</p>}
          {sections && hits.length === 0 && (
            <p className="docs-search-note">{words('docs.searchNone', { query: query.trim() })}</p>
          )}
          {hits.length > 0 && (
            <ul>
              {hits.map((hit) => (
                <li key={hit.href}>
                  <Link href={hit.href} onClick={() => setQuery('')}>
                    <span className="docs-hit-page">{hit.section.pageTitle}</span>
                    <strong className="docs-hit-title">{hit.section.title}</strong>
                    {hit.snippet && <span className="docs-hit-text">{hit.snippet}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
