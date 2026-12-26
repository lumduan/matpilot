/**
 * Which episodes of MatPilot's video series are out (ADR 0044 D3): the ids of ./list.ts whose
 * video is public on YouTube. An episode is on the Videos page only when it is here; the page's
 * link in the top bar and its line on the home page appear with the first one.
 *
 * To add one on the day its video goes public: its video on the list in ../videos.ts, then its id
 * here. `list.test.ts` checks the two agree. This module imports nothing, because every page's top
 * bar reads it.
 */
export const OUT_EPISODES: readonly string[] = [];

/** Whether any episode is out, so that the Videos page is linked from the other pages. */
export const VIDEOS_OUT = OUT_EPISODES.length > 0;
