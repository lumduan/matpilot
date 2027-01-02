/**
 * How a run becomes a film (ADR 0062): which moment of the run each of its pictures shows. The run's
 * playback is known to the millisecond, so a film is drawn picture by picture, as slowly as the
 * device needs, and plays evenly all the same. Pure.
 */

/** A film's size: what an old phone still makes, even, and in whole blocks of 16 as encoders want. */
export const FILM = { width: 960, height: 720 } as const;

/** A run that would be longer than this, seconds, plays faster: nobody watches much longer. */
const MOST_S = 20;
/** How fast a run may play: whole numbers, so the film can say it ("×4"). */
const SPEEDS = [1, 2, 3, 4, 6, 8] as const;

/** Before the robot drives: the eye finds it first. */
const BEFORE_S = 0.5;
/** After the run: its last picture, the change to what it came to, and that held. */
const AFTER_S = 0.4;
const CHANGE_S = 0.5;
const HELD_S = 2.2;

/** Pictures a second, and for a device that takes long to draw each. */
export const PER_SECOND = 30;
export const PER_SECOND_SLOW = 15;
/** A film that would take longer to draw than this, ms, has half the pictures. */
const TOO_LONG_MS = 45_000;

/** A picture of the film. */
export interface FilmMoment {
  /** The run's own time, ms. */
  readonly runMs: number;
  /** How much of what the run came to is seen over it: 0 (the run alone) to 1. */
  readonly after: number;
}

export interface FilmPlan {
  readonly speed: number;
  readonly perSecond: number;
  readonly pictures: number;
  readonly at: (picture: number) => FilmMoment;
}

/** How many times as fast as the robot drove. */
export function filmSpeed(runMs: number): number {
  return SPEEDS.find((speed) => runMs / speed <= MOST_S * 1000) ?? SPEEDS.at(-1)!;
}

export function planFilm(runMs: number, perSecond: number = PER_SECOND): FilmPlan {
  const speed = filmSpeed(runMs);
  const driving = runMs / speed / 1000;
  const over = BEFORE_S + driving + AFTER_S;
  return {
    speed,
    perSecond,
    pictures: Math.ceil((over + CHANGE_S + HELD_S) * perSecond),
    at: (picture) => {
      const s = picture / perSecond;
      return {
        runMs: Math.max(0, Math.min(runMs, (s - BEFORE_S) * 1000 * speed)),
        after: Math.max(0, Math.min(1, (s - over) / CHANGE_S)),
      };
    },
  };
}

/** Pictures a second for a device that draws one in `ms`. */
export const perSecondFor = (runMs: number, ms: number): number =>
  planFilm(runMs).pictures * ms > TOO_LONG_MS ? PER_SECOND_SLOW : PER_SECOND;
