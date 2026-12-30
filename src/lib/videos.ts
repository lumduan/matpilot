/**
 * MatPilot's own videos on YouTube (ADR 0034): the one list of them, and the only place in src/
 * that writes a YouTube address (D1; `videos.test.ts` reads src/ for any other).
 *
 * - An id goes on the list in a pull request, and only when the video is public or unlisted, or is
 *   private and set on YouTube to become public at its episode's time (ADR 0051 D3: until then no
 *   page links to it). Nothing asks YouTube whether an id is ours; a person checks the list, as only
 *   the maintainer uploads to the channel.
 * - Which of them are out now is ./video-programs/out.ts's to say: the functions here take a list.
 * - A link is `https://www.youtube.com/watch?v=<id>`, with no tracking or sharing parameters, in a
 *   new tab, `rel="noopener noreferrer"` (D2). Never a player, and no picture from YouTube (D3):
 *   `scripts/verify-export.mjs` check 9 holds every exported page to it with `youTubeLinkProblems`.
 *
 * It imports nothing at run time: scripts/verify-export.mjs reads it as it is.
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
  /** The project it is for (ADR 0033), by its id. */
  readonly project?: string;
  /**
   * The episode of the series it is, by its id in ./video-programs/list.ts: it is linked from that
   * episode's time on (./video-programs/calendar.ts, ADR 0051). An episode that is a project's film
   * has both.
   */
  readonly episode?: string;
  /** When it went on the list, as YYYY-MM-DD. */
  readonly listed: string;
}

/**
 * The videos, in the order they went on the list. An episode's:
 * `{ id: '…', title: 'video.…', episode: 's1-e1', project: 'lane-keeping', listed: '…' }`.
 */
export const MATPILOT_VIDEOS: readonly MatPilotVideo[] = [];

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

/**
 * A project's video (ADR 0033 D8) among those that are out (`videosOut`, ./video-programs/out.ts),
 * or `null` (D9: "coming").
 */
export const projectVideo = (
  project: string,
  videos: readonly MatPilotVideo[],
): MatPilotVideo | null => videos.find((video) => video.project === project) ?? null;

/** An episode's video among those that are out (`videosOut`), or `null`. */
export const episodeVideo = (
  episode: { readonly id: string },
  videos: readonly MatPilotVideo[],
): MatPilotVideo | null => videos.find((video) => video.episode === episode.id) ?? null;

/** What a link to a video says to the browser (D2): a new tab, and nothing of the page. */
export const VIDEO_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Whether a video's link can be followed now. */
export type VideoLinkState = 'coming' | 'offline' | 'ready';

/**
 * Greyed, never hidden (D4): "coming" while the video is not on the list or not out (ADR 0033 D9),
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
 * the channel's page or a watch address of one of these ids, those of the list that are out, opens
 * a new tab, and has `rel` with `noopener` and `noreferrer`. What is wrong, one line each; none when
 * all is well.
 */
export function youTubeLinkProblems(html: string, videos: readonly MatPilotVideo[]): string[] {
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
        `links to ${href}, which is neither MatPilot's channel nor a video of its own that is out`,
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
