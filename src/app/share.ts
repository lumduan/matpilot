import type { Metadata } from 'next';
import { PROJECT_NAME } from '@/lib/project';

/** The picture of a shared link (LINE, Facebook, a chat), 1200 × 630. */
interface SharePicture {
  readonly url: string;
  readonly alt: string;
}

/**
 * The site's own link picture (public/og-image.png). Its `v` changes with the picture, so chat apps
 * and the CDN, which keep a picture by its address, fetch the new one: v2 (2026-12-08) is
 * square-safe.
 */
const SITE_PICTURE: SharePicture = {
  url: '/og-image.png?v=3',
  alt: 'MatPilot: code your robot, test it on a mat in 3D, and learn one level at a time.',
};

/**
 * What a shared link shows. A page with no card of its own has the root layout's, which gives no
 * title and no words: Next.js then takes the page's own title and description.
 *
 * `url: './'` is the page's own address, never the site's. Facebook treats every link with one
 * `og:url` as one thing, with one title and picture
 * (https://developers.facebook.com/docs/sharing/webmasters/getting-started/versioned-link/): with
 * the home page's address on every page, as until 2026-12-29, a post with a project's link showed
 * the home page's card. scripts/verify-export.mjs, check 12, holds every page to it.
 *
 * A page that gives a part of this gives all of it: Next.js does not join a page's `openGraph` with
 * the layout's.
 */
export function shareCard(
  words: { readonly title?: string; readonly description?: string } = {},
  picture: SharePicture = SITE_PICTURE,
): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type: 'website',
      siteName: PROJECT_NAME,
      url: './',
      ...words,
      images: [{ ...picture, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', ...words, images: [picture.url] },
  };
}

/** English, then Thai: a page is one file for every language, and a link's card is read from it. */
export const inBoth = (english: string, thai: string | undefined, between = ' · '): string =>
  thai && thai !== english ? `${english}${between}${thai}` : english;

/** A project's picture (scripts/docs-pictures/readme_pictures.py --only share). */
export const projectPicture = (project: { id: string; title: string }): SharePicture => ({
  url: `/share/${project.id}.jpg`,
  alt: `${project.title}, a MatPilot project: its robot on its mat in 3D.`,
});
