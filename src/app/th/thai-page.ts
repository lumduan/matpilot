import type { Metadata } from 'next';
import { languagePair, shareCard, SITE_PICTURE, type SharePicture } from '@/app/share';

/** The site's own link picture, described in Thai. */
const THAI_SITE_PICTURE: SharePicture = {
  ...SITE_PICTURE,
  alt: 'MatPilot: เขียนโปรแกรมหุ่นยนต์ของคุณ ลองบนสนาม 3D และเรียนไปทีละด่าน',
};

/**
 * What a Thai address tells search engines and chat apps (ADR 0048): its title and words in Thai
 * only, and its English twin's address. `path` is the page's path without `/th`.
 */
export const thaiPage = (
  path: string,
  words: { readonly title: string; readonly description: string },
  picture: SharePicture = THAI_SITE_PICTURE,
): Metadata => ({
  ...words,
  ...languagePair(path),
  ...shareCard(words, picture, 'th_TH'),
});
