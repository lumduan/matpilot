/**
 * MatPilot's own videos on YouTube (ADR 0034): the one list of them, and the only place in src/
 * that writes a YouTube address (D1; `videos.test.ts` reads src/ for any other).
 *
 * - An id goes on the list in a pull request, any day before its film is out. The pages link to it
 *   from the first build after YouTube says it is public (ADR 0051), and no longer once it is not:
 *   nobody writes a day here. Nothing asks YouTube whether an id is ours; a person checks the list,
 *   as only the maintainer uploads to the channel.
 * - A link is `https://www.youtube.com/watch?v=<id>`, with no tracking or sharing parameters, in a
 *   new tab, `rel="noopener noreferrer"` (D2). Never a player, and no picture from YouTube (D3):
 *   `scripts/verify-export.mjs` check 9 holds every exported page to it with `youTubeLinkProblems`.
 *
 * It imports nothing at run time: scripts/verify-export.mjs and scripts/videos-public.mjs read it as
 * it is.
 */
import type { WordKey } from './i18n/words';

/** MatPilot's channel, @matpilot-edu, set "not made for kids". */
export const CHANNEL_URL = 'https://www.youtube.com/@matpilot-edu';

/** One of MatPilot's videos. */
export interface MatPilotVideo {
  /** YouTube's id: 11 letters, digits, `-` or `_`. */
  readonly id: string;
  /** The key of its title in src/lib/i18n/en.ts and th.ts. */
  readonly title: WordKey;
  /** What it is for: a project's video (ADR 0033), by the project's id. */
  readonly project?: string;
  /**
   * An episode of the series whose programs no project has, by its id in ./video-programs/list.ts
   * (ADR 0044 D5). A video has a project or an episode, never both.
   */
  readonly episode?: string;
  /** A season's trailer, by the season's number there; it is no episode and no project's. */
  readonly trailer?: number;
  /** When it went on the list, as YYYY-MM-DD. */
  readonly listed: string;
}

/**
 * The list, in the order the videos went on it: public ones, and ones still private that are to
 * become public (**never unlisted**: this list is public, and whoever has an unlisted video's id can
 * watch it). The pages never read this one, but `MATPILOT_VIDEOS`.
 */
export const LISTED_VIDEOS: readonly MatPilotVideo[] = [
  {
    id: 'Or-GAtvGnl8',
    title: 'video.title.lane-keeping',
    project: 'lane-keeping',
    listed: '2026-12-31',
  },
  {
    id: 'dx39VJXEA20',
    title: 'video.title.trailer-1',
    trailer: 1,
    listed: '2027-01-02',
  },
  {
    id: 'MU6pu03dG38',
    title: 'video.title.where-am-i',
    project: 'where-am-i',
    listed: '2027-01-02',
  },
];

/** The ids that were public on YouTube when the site was built (next.config.ts, ADR 0051). */
const PUBLIC: readonly string[] = (process.env.VIDEOS_PUBLIC ?? '').split(',');

/** The videos the pages link to: those of the list that are public. */
export const MATPILOT_VIDEOS: readonly MatPilotVideo[] = LISTED_VIDEOS.filter((video) =>
  PUBLIC.includes(video.id),
);

/** A YouTube video id. */
export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const WATCH = 'https://www.youtube.com/watch?v=';

/** The one way to make a video's address (D1, D2): from an id on the list, else `null`. */
export function videoHref(
  id: string,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): string | null {
  return VIDEO_ID.test(id) && videos.some((video) => video.id === id) ? `${WATCH}${id}` : null;
}

/** The video on the list whose address this is, or `null`. */
export function videoAt(
  href: string,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): MatPilotVideo | null {
  if (!href.startsWith(WATCH)) return null;
  const id = href.slice(WATCH.length);
  return videoHref(id, videos) === href ? (videos.find((video) => video.id === id) ?? null) : null;
}

/** A project's video (ADR 0033 D8), or `null` while it is not on the list (D9: "coming"). */
export const projectVideo = (
  project: string,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): MatPilotVideo | null => videos.find((video) => video.project === project) ?? null;

/**
 * An episode's video (ADR 0044 D5), or `null` while it is not on the list: its project's, where
 * the episode is a project's film, else its own.
 */
export const episodeVideo = (
  episode: { readonly id: string; readonly project?: string },
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): MatPilotVideo | null =>
  episode.project
    ? projectVideo(episode.project, videos)
    : (videos.find((video) => video.episode === episode.id) ?? null);

/** A season's trailer, or `null` while it is not public or has none (ADR 0044, amendment of 2027-01-02). */
export const seasonTrailer = (
  season: number,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): MatPilotVideo | null => videos.find((video) => video.trailer === season) ?? null;

/** What a link to a video says to the browser (D2): a new tab, and nothing of the page. */
export const VIDEO_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Whether a video's link can be followed now. */
export type VideoLinkState = 'coming' | 'offline' | 'ready';

/**
 * Greyed, never hidden (D4): "coming" while the video is not on the list (ADR 0033 D9),
 * "offline" while the browser says it is, else "ready".
 */
export const videoLinkState = (video: MatPilotVideo | null, online: boolean): VideoLinkState =>
  video === null ? 'coming' : online ? 'ready' : 'offline';

/** An address on YouTube's sites, for check 9. */
const YOUTUBE_HOST = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:youtube\.com|youtu\.be)(?:[/?#:]|$)/i;

const ANCHOR = /<a\b[^>]*>/gi;
const ATTRIBUTE = /\b([a-z][a-z0-9:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

const decode = (text: string) =>
  text
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

/**
 * Check 9 of scripts/verify-export.mjs (D3): every link in a page to youtube.com or youtu.be is
 * the channel's page or a watch address of an id on the list, opens a new tab, and has `rel`
 * with `noopener` and `noreferrer`. What is wrong, one line each; none when all is well.
 */
export function youTubeLinkProblems(
  html: string,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): string[] {
  const problems: string[] = [];
  for (const [tag] of html.matchAll(ANCHOR)) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(ATTRIBUTE)) {
      attributes.set(match[1]!.toLowerCase(), decode(match[2] ?? match[3] ?? match[4] ?? ''));
    }
    const href = attributes.get('href')?.trim() ?? '';
    if (!YOUTUBE_HOST.test(href)) continue;
    if (href !== CHANNEL_URL && !videoAt(href, videos)) {
      problems.push(
        `links to ${href}, which is neither MatPilot's channel nor a video on its list`,
      );
    }
    if (attributes.get('target') !== '_blank') problems.push(`links to ${href} in the same tab`);
    const rel = new Set((attributes.get('rel') ?? '').toLowerCase().split(/\s+/));
    if (!rel.has('noopener') || !rel.has('noreferrer')) {
      problems.push(`links to ${href} without rel="noopener noreferrer"`);
    }
  }
  return problems;
}
