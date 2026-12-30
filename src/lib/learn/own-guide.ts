/**
 * A made guide's steps (ADR 0023 D16): things to do with the real robot, ticked off one by one,
 * as unit 0's guides. A step may link to one of MatPilot's own pages, chosen from a list: words
 * from a file are never links to other sites (D6).
 */
import { EN } from '../i18n/en';
import { movedTo } from '../moved';
import { MATPILOT_VIDEOS, videoAt, videoHref } from '../videos';
import { anyEpisodeOut, isVideoOut } from '../video-programs/out';
import { ALL_LEVELS, PROJECTS, projectHref } from './cards';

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
 * against the Docs' own, src/components/docs/pages.ts), the projects' pages (ADR 0033), every
 * level, the course's and the projects', and MatPilot's own videos on YouTube, from their list
 * (ADR 0034 D5: a file that links to one is version 7, ./own-file.ts). A file may link to any of
 * them; the level maker offers `guidePagesNow`.
 */
export const GUIDE_PAGES: readonly GuidePage[] = [
  { href: '/blocks', label: 'Blocks' },
  { href: '/robot', label: 'Robots' },
  { href: '/mats', label: 'Mats' },
  { href: '/learn', label: 'Learn' },
  { href: '/videos', label: 'Videos' },
  { href: '/docs', label: 'Docs: Start here' },
  { href: '/docs/get-started', label: 'Docs: Get started' },
  { href: '/docs/learn', label: 'Docs: Learn' },
  { href: '/docs/blocks', label: 'Docs: Blocks' },
  { href: '/docs/every-block', label: 'Docs: Every block' },
  { href: '/docs/robots', label: 'Docs: Robots' },
  { href: '/docs/mats', label: 'Docs: Mats' },
  { href: '/docs/lines-and-walls', label: 'Docs: Lines and walls' },
  { href: '/docs/teaching', label: 'Docs: Teaching' },
  { href: '/docs/on-paper', label: 'Docs: On paper' },
  { href: '/docs/grown-ups', label: 'Docs: For grown-ups' },
  { href: '/docs/privacy', label: 'Docs: Privacy' },
  { href: '/docs/credits', label: 'Docs: Credits' },
  { href: '/learn/projects', label: 'Learn: Projects' },
  ...PROJECTS.map((project) => ({
    href: projectHref(project),
    label: `Project ${project.number} ${project.title}`,
  })),
  ...ALL_LEVELS.map((level) => ({
    href: `/learn/${level.id}`,
    label: `Level ${level.number} ${level.title}`,
  })),
  ...MATPILOT_VIDEOS.map((video) => ({
    href: videoHref(video.id)!,
    label: `Video: ${EN[video.title]}`,
  })),
];

/**
 * The pages to choose from at a time (`useVideoClock`): a video once it is out, and the Videos page
 * once an episode is, as in the top bar (ADR 0044 D6). What a step links to already stays.
 */
export const guidePagesNow = (now: number, linked: string | null = null): readonly GuidePage[] =>
  GUIDE_PAGES.filter(({ href }) => {
    if (href === linked) return true;
    const video = videoAt(href);
    return video ? isVideoOut(video, now) : href !== '/videos' || anyEpisodeOut(now);
  });

/**
 * The page a step links to, or `null` when it is not one of the list's. A page that moved
 * (../moved.ts) is found by its old address too, so a guide made before still opens.
 */
export const guidePage = (href: string | null): GuidePage | null => {
  if (href === null) return null;
  const at = movedTo(href) ?? href;
  return GUIDE_PAGES.find((page) => page.href === at) ?? null;
};
