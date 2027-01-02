import type { Metadata } from 'next';
import { languagePair, shareCard, SITE_PICTURE, type SharePicture } from '@/app/share';

/** The site's own link picture, described in Spanish. */
const SPANISH_SITE_PICTURE: SharePicture = {
  ...SITE_PICTURE,
  alt: 'MatPilot: programa tu robot, pruébalo en un tapete en 3D y aprende nivel por nivel.',
};

/**
 * What a Spanish address tells search engines and chat apps, as src/app/th/thai-page.ts does for a
 * Thai one: its title and words in Spanish only, and its twins' addresses. `path` is the page's path
 * without `/es`. The card's language is Latin America's Spanish, as Open Graph writes it.
 */
export const spanishPage = (
  path: string,
  words: { readonly title: string; readonly description: string },
  picture: SharePicture = SPANISH_SITE_PICTURE,
): Metadata => ({
  ...words,
  ...languagePair(path),
  ...shareCard(words, picture, 'es_LA'),
});
