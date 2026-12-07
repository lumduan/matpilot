import type { MetadataRoute } from 'next';
import { DOC_PAGES } from '@/components/docs/pages';
import { LEVELS } from '@/lib/learn/course';
import { SITE_URL } from '@/lib/project';

// Written once, at build time, into the static export (out/sitemap.xml).
export const dynamic = 'force-static';

/** The pages search engines may list: the editors, the Docs and every Learn level. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/blocks',
    '/robot',
    '/mats',
    '/learn',
    '/program',
    '/hardware-test',
    ...DOC_PAGES.map((page) => page.href),
    ...LEVELS.map((level) => `/learn/${level.id}`),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}` }));
}
