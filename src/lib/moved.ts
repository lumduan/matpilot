import { withoutLocale } from './i18n/addresses';

/**
 * Pages that moved, by their old address, so an old link or bookmark still arrives: the site's
 * "not found" page sends the browser on (src/app/not-found.tsx), and a made level's guide that
 * links to an old address opens with the new one (./learn/own-guide.ts).
 *
 * - /robots moved to /robot on 2026-12-07: a static export writes each page's data beside it as
 *   `<page>.txt`, so the Robots page's data was served as /robots.txt, the file search engines
 *   read for their rules (./site-routes.test.ts keeps such names free).
 *
 * And a Thai address (`/th/…`, ADR 0048) that a person made up for a page with none, as /th/blocks,
 * leads to the page itself, which shows Thai to them (./i18n/store.ts, `openedIn`).
 */
export const MOVED_PAGES: Readonly<Record<string, string>> = { '/robots': '/robot' };

/** Where the page of an address the site does not have is, from its path (`/robots`), or `null`. */
export function movedTo(path: string): string | null {
  const bare = path.length > 1 ? path.replace(/\/+$/, '') : path;
  const page = withoutLocale(bare);
  return MOVED_PAGES[page] ?? (page === bare ? null : page);
}
