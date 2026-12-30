/**
 * Which of MatPilot's videos are out (ADR 0044 D3, ADR 0051). An episode is out when its video is
 * on the list in ../videos.ts and its time in ./calendar.ts has come. From then on it is on the
 * Videos page and its video is linked; the page's link in the top bar and its line on the home page
 * come with the first one.
 *
 * `now` is `useVideoClock()`'s (src/hooks/useVideoClock.ts), so an open page follows. Every page's
 * top bar reads this: it imports the two lists and nothing else.
 */
import { MATPILOT_VIDEOS, type MatPilotVideo } from '../videos';
import { shownFrom } from './calendar';

/** Whether a video on the list is linked at a time: an episode's from its time on, any other at once. */
export const isVideoOut = (video: MatPilotVideo, now: number): boolean =>
  video.episode === undefined || shownFrom(video.episode) <= now;

/** The videos on the list that are linked at a time. */
export const videosOut = (
  now: number,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): readonly MatPilotVideo[] => videos.filter((video) => isVideoOut(video, now));

/** Whether any episode is out, so that the Videos page is linked from the other pages. */
export const anyEpisodeOut = (
  now: number,
  videos: readonly MatPilotVideo[] = MATPILOT_VIDEOS,
): boolean => videosOut(now, videos).some((video) => video.episode !== undefined);

/**
 * Whether an episode's video is on the list, out or not. From then on search engines may list the
 * Videos page (its metadata and the sitemap are made when the site is built, not on the day).
 */
export const EPISODES_LISTED = MATPILOT_VIDEOS.some((video) => video.episode !== undefined);
