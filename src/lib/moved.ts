/**
 * Pages that moved, by their old address, so an old link or bookmark still arrives: the site's
 * "not found" page sends the browser on (src/app/not-found.tsx), and a made level's guide that
 * links to an old address opens with the new one (./learn/own-guide.ts).
 *
 * - /robots moved to /robot on 2026-12-07: a static export writes each page's data beside it as
 *   `<page>.txt`, so the Robots page's data was served as /robots.txt, the file search engines
 *   read for their rules (./site-routes.test.ts keeps such names free).
 */
export const MOVED_PAGES: Readonly<Record<string, string>> = { '/robots': '/robot' };

/** Where a page that moved is now, from its path (`/robots`, `/robots/`), or `null`. */
export function movedTo(path: string): string | null {
  const bare = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return MOVED_PAGES[bare] ?? null;
}
