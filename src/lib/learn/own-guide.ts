/**
 * A made guide's steps (ADR 0023 D16): things to do with the real robot, ticked off one by one,
 * as unit 0's guides. A step may link to one of MatPilot's own pages, chosen from a list: words
 * from a file are never links to other sites (D6).
 */
import { LEVELS, levelNumber } from './course';

/** A step of a made guide; `link` is one of `GUIDE_PAGES`' addresses, or `null`. */
export interface OwnStep {
  readonly text: string;
  readonly link: string | null;
}

export interface GuidePage {
  readonly href: string;
  readonly label: string;
}

/**
 * The pages a step may link to: the editors, the Docs (`own-guide.test.ts` checks the list
 * against the Docs' own, src/components/docs/pages.ts), and the course's levels.
 */
export const GUIDE_PAGES: readonly GuidePage[] = [
  { href: '/blocks', label: 'Blocks' },
  { href: '/robots', label: 'Robots' },
  { href: '/mats', label: 'Mats' },
  { href: '/learn', label: 'Learn' },
  { href: '/docs', label: 'Docs: Start here' },
  { href: '/docs/get-started', label: 'Docs: Get started' },
  { href: '/docs/learn', label: 'Docs: Learn' },
  { href: '/docs/blocks', label: 'Docs: Blocks' },
  { href: '/docs/every-block', label: 'Docs: Every block' },
  { href: '/docs/robots', label: 'Docs: Robots' },
  { href: '/docs/mats', label: 'Docs: Mats' },
  { href: '/docs/lines-and-walls', label: 'Docs: Lines and walls' },
  { href: '/docs/grown-ups', label: 'Docs: For grown-ups' },
  { href: '/docs/credits', label: 'Docs: Credits' },
  ...LEVELS.map((level) => ({
    href: `/learn/${level.id}`,
    label: `Level ${levelNumber(level)} ${level.title}`,
  })),
];

/** The page a step links to, or `null` when it is not one of the list's. */
export const guidePage = (href: string | null): GuidePage | null =>
  href === null ? null : (GUIDE_PAGES.find((page) => page.href === href) ?? null);
