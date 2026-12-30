/**
 * The day and time of every episode of MatPilot's video series (docs/adr/0051-films-on-their-day.md):
 * the one place they are written. The pages compare them with the visitor's clock, so an episode
 * shows by itself when its time has come. No release is needed on the day.
 *
 * **To move an episode, change its day in `EPISODE_DAYS`** and the days after it, if they move too.
 * YouTube has a time of its own for each video: change it there as well (ADR 0051 D5 says which of
 * the two first).
 *
 * A day here puts nothing on the site by itself: an episode shows only when its video is on the
 * list in ../videos.ts too.
 *
 * It imports nothing: next.config.ts and scripts/verify-export.mjs read it as it is.
 */

/** Whether visitors are told the next episode's day. Off: the page says "coming soon". */
export const SHOW_NEXT_DAY: boolean = false;

/** The hour an episode comes out, in UTC: 21:00 in Thailand. */
export const EPISODE_TIME = '14:00';

/**
 * Season by season, the day of each episode: a Sunday, with a week off between two seasons. `null`
 * is an episode with no day yet. An episode at another hour has it written out in UTC:
 * `'2027-01-17T15:30'`.
 */
export const EPISODE_DAYS: Readonly<Record<number, readonly (string | null)[]>> = {
  1: ['2027-01-10', '2027-01-17', '2027-01-24', '2027-01-31', '2027-02-07', '2027-02-14'],
  2: ['2027-02-28', '2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04'],
  3: ['2027-04-18', '2027-04-25', '2027-05-02', '2027-05-09', '2027-05-16', '2027-05-23'],
  4: ['2027-06-06', '2027-06-13', '2027-06-20', '2027-06-27', '2027-07-04', '2027-07-11'],
  5: ['2027-07-25', '2027-08-01', '2027-08-08', '2027-08-15', '2027-08-22', '2027-08-29'],
  6: ['2027-09-12', '2027-09-19', '2027-09-26', '2027-10-03', '2027-10-10', '2027-10-17'],
  7: ['2027-10-31', '2027-11-07', '2027-11-14', '2027-11-21', '2027-11-28', '2027-12-05'],
  8: ['2027-12-19', '2027-12-26', '2028-01-02', '2028-01-09', '2028-01-16', '2028-01-23'],
  9: ['2028-02-06', '2028-02-13', '2028-02-20', '2028-02-27', '2028-03-05', '2028-03-12'],
};

/**
 * How long after its time an episode shows here: YouTube may take some minutes to open a video, and
 * a visitor's clock may be a little fast. Before that, the link would lead to a private video.
 */
export const GRACE_MINUTES = 10;

const momentOf = (day: string): number =>
  Date.parse(`${day.includes('T') ? day : `${day}T${EPISODE_TIME}`}:00Z`);

const MOMENTS: ReadonlyMap<string, number> = new Map(
  Object.entries(EPISODE_DAYS).flatMap(([season, days]) =>
    days.flatMap((day, index): [string, number][] =>
      day === null ? [] : [[`s${season}-e${index + 1}`, momentOf(day)]],
    ),
  ),
);

/** When an episode (`s1-e1`, as in ./list.ts) comes out, or `null` while it has no day. */
export const episodeMoment = (episode: string): number | null => MOMENTS.get(episode) ?? null;

/** From when an episode shows on the site; never, while it has no day. */
export const shownFrom = (episode: string): number => {
  const moment = episodeMoment(episode);
  return moment === null ? Infinity : moment + GRACE_MINUTES * 60_000;
};

/** Every time at which the pages change, in order. */
const CHANGES: readonly number[] = [...MOMENTS.keys()].map(shownFrom).sort((a, b) => a - b);

/**
 * The last change at or before a time, or 0. Everything here says the same for it as for the time
 * itself, so a page is drawn again only when something has changed (src/hooks/useVideoClock.ts).
 */
export const lastChange = (now: number): number => CHANGES.findLast((at) => at <= now) ?? 0;

/** The first change after a time, or `null` after the last. */
export const nextChange = (now: number): number | null => CHANGES.find((at) => at > now) ?? null;
