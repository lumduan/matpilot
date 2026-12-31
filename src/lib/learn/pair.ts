/**
 * Two children at one computer (docs/adr/0060-two-at-one-computer.md). A room with few computers puts
 * two children at each: both get the stars of a level they pass together, and the page shows, in a
 * picture, who presses and who tells, and changes them over at each new level. Programmers who
 * work so call the two the driver and the navigator.
 *
 * Kept for the browser's tab only, and for an hour in which nobody uses it: a class changes seats, and
 * a friend forgotten here must not go on collecting stars.
 */
import type { Learners } from './learners';
import {
  levelProgress,
  mergeProgress,
  withPass,
  withPlayed,
  withProgram,
  type Progress,
} from './progress';

/** In the tab's own storage (`sessionStorage`), gone with the tab. */
export const PAIR_KEY = 'matpilot.learn.pair.tab';

/** Two are here no longer once nobody has used the page for so long: a lesson's hour. */
export const PAIR_LASTS_MS = 60 * 60 * 1000;

export interface Pair {
  /** Whose page it is: the one learning (`Learners.current`), as with one child here. */
  readonly learner: string;
  /** The friend beside them. */
  readonly partner: string;
  /** Who presses now, one of the two; the other tells. */
  readonly hands: string;
  /** The level they passed last: the next other level opened changes them over. */
  readonly passed?: string;
  /** When the page was last used, ms. */
  readonly used: number;
}

/** Two sit down: the one whose page it is presses first. */
export const newPair = (learner: string, partner: string, now: number): Pair => ({
  learner,
  partner,
  hands: learner,
  used: now,
});

export const pairText = (pair: Pair): string => JSON.stringify(pair);

/** The two as the tab keeps them, or null when what is kept is no pair. */
export function readPair(raw: string | null): Pair | null {
  let data: unknown = null;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { learner, partner, hands, passed, used } = data as Record<string, unknown>;
  if (typeof learner !== 'string' || typeof partner !== 'string' || learner === partner) {
    return null;
  }
  if (typeof used !== 'number' || !Number.isFinite(used)) return null;
  return {
    learner,
    partner,
    hands: hands === partner ? partner : learner,
    ...(typeof passed === 'string' ? { passed } : {}),
    used,
  };
}

/**
 * Whether the two are still here: the page is still the first one's, the friend is still a learner
 * on this computer, and somebody has used the page within the hour.
 */
export const stillHere = (pair: Pair, learners: Learners, now: number): boolean =>
  learners.current === pair.learner &&
  learners.list.some((each) => each.id === pair.partner) &&
  Math.abs(now - pair.used) < PAIR_LASTS_MS;

/** The one who tells. */
export const tells = (pair: Pair): string =>
  pair.hands === pair.learner ? pair.partner : pair.learner;

/** The other one presses now. */
export const changedOver = (pair: Pair): Pair => ({
  learner: pair.learner,
  partner: pair.partner,
  hands: tells(pair),
  used: pair.used,
});

/** A level opened: another one than they passed last changes them over. */
export const atLevel = (pair: Pair, level: string): Pair =>
  pair.passed !== undefined && pair.passed !== level ? changedOver(pair) : pair;

/** A level passed by the two. */
export interface SharedPass {
  readonly level: string;
  readonly stars: number;
  readonly blocks: number;
  /** The first child's programs in it, by the id they are kept under (robot B's has its own). */
  readonly from: { readonly progress: Progress; readonly ids: readonly string[] };
  /**
   * Of these ids, the ones the friend only opened once: what is kept is the level's start program
   * (./start-program.ts), which is none of theirs.
   */
  readonly opened?: readonly string[];
}

/**
 * The friend's progress after a level the two passed. It gains and never loses, as with stars taken
 * from another device (./stars-here.ts): the better result of the level stays, the program only
 * where they had none of their own, and Carry on goes on from the place they had.
 */
export function withSharedPass(
  theirs: Progress,
  { level, stars, blocks, from, opened = [] }: SharedPass,
): Progress {
  let came = withPass({ levels: {} }, level, stars, blocks);
  for (const id of from.ids) {
    const { program } = levelProgress(from.progress, id);
    if (program) came = withProgram(came, id, program);
  }
  const levels = { ...theirs.levels };
  for (const id of opened) {
    if (Object.hasOwn(levels, id)) levels[id] = { ...levels[id]!, program: null };
  }
  const both = mergeProgress({ ...theirs, levels }, came);
  // Its programs are kept for a week only (withPlayed), whoever's they are.
  return came.last === undefined ? withPlayed(both, level) : both;
}
