/**
 * Whether any episode of MatPilot's video series, or a season's trailer, is out (ADR 0044 D3, ADR
 * 0051): its video is on the list in ../videos.ts, and was public on YouTube when the site was built.
 * With the first one come
 * the Videos page's link in the top bar and its line on the home page. Every page's top bar reads
 * this: it imports the list and nothing else.
 */
import { MATPILOT_VIDEOS } from '../videos';

/** Whether anything of the series is out, so that the Videos page is linked from the other pages. */
export const VIDEOS_OUT = MATPILOT_VIDEOS.some(({ project, episode, trailer }) =>
  [project, episode, trailer].some((each) => each !== undefined),
);
