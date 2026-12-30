import type { MetadataRoute } from 'next';
import { DOC_PAGES } from '@/components/docs/pages';
import { ALL_LEVELS, PROJECTS, projectHref } from '@/lib/learn/cards';
import { ADDRESS_LOCALES, addressIn, inEveryLanguage } from '@/lib/i18n/addresses';
import { SITE_URL } from '@/lib/project';
import { EPISODES_LISTED } from '@/lib/video-programs/out';
import { addressesOf } from './share';

// Written once, at build time, into the static export (out/sitemap.xml).
export const dynamic = 'force-static';

const siteUrl = (path: string): string => `${SITE_URL}${path === '/' ? '' : path}`;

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
    // The Videos page, once an episode's video is on the list (ADR 0044 D6, ADR 0051 D7).
    ...(EPISODES_LISTED ? ['/videos'] : []),
    '/program',
    '/hardware-test',
    ...DOC_PAGES.map((page) => page.href),
    ...PROJECTS.map(projectHref),
    ...ALL_LEVELS.map((level) => `/learn/${level.id}`),
  ];
  // A page with a Thai address (ADR 0048) is listed at each, with the same list of both: what
  // languagePair (./share.ts) says in the pages themselves.
  return paths.flatMap((path) => {
    if (!inEveryLanguage(path)) return [{ url: siteUrl(path) }];
    const languages = Object.fromEntries(
      Object.entries(addressesOf(path)).map(([language, address]) => [language, siteUrl(address)]),
    );
    return [path, ...ADDRESS_LOCALES.map((locale) => addressIn(locale, path))].map((address) => ({
      url: siteUrl(address),
      alternates: { languages },
    }));
  });
}
