/**
 * "Try on screen" on the Blocks page: the note it leaves for the Mats page, which then puts out a
 * mat if there is none, stands the program's robot on it and runs the blocks' Python in 3D (the
 * program itself is the hand-over the Mats page always reads, ./handoff.ts). The note is for the
 * page opened next and no other: it is taken once, and an old one is nothing.
 */
export const TRY_KEY = 'matpilot.mats.try.v1';

/** A note older than this was for a page that never opened. */
export const TRY_MAX_AGE_MS = 60_000;

export interface TryNote {
  /** The id of the program's robot, or `null` when it has none. */
  readonly robotId: string | null;
}

export const tryData = (robotId: string | null, now: number): string =>
  JSON.stringify({ robotId, at: now });

export function readTry(raw: string | null, now: number): TryNote | null {
  if (raw === null) return null;
  try {
    const data = JSON.parse(raw) as { robotId?: unknown; at?: unknown } | null;
    if (typeof data?.at !== 'number' || now - data.at > TRY_MAX_AGE_MS || data.at > now + 1000) {
      return null;
    }
    return { robotId: typeof data.robotId === 'string' ? data.robotId : null };
  } catch {
    return null;
  }
}
