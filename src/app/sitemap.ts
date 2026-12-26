import type { MetadataRoute } from 'next';
import { DOC_PAGES } from '@/components/docs/pages';
import { ALL_LEVELS, PROJECTS, projectHref } from '@/lib/learn/projects';
import { SITE_URL } from '@/lib/project';
import { VIDEOS_OUT } from '@/lib/video-programs/out';

// Written once, at build time, into the static export (out/sitemap.xml).
export const dynamic = 'force-static';

/**
 * The pages search engines may list: the editors, the Docs, the projects' pages (ADR 0033) and
 * every Learn level, the course's and the projects'.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/blocks',
    '/robot',
    '/mats',
    '/learn',
    '/learn/projects',
    // The Videos page, once an episode is out (ADR 0044 D6).
    ...(VIDEOS_OUT ? ['/videos'] : []),
    '/program',
    '/hardware-test',
    ...DOC_PAGES.map((page) => page.href),
    ...PROJECTS.map(projectHref),
    ...ALL_LEVELS.map((level) => `/learn/${level.id}`),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}` }));
}
