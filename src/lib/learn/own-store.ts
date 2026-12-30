/**
 * The made levels kept in this browser (ADR 0023 D5): a list in local storage, saved as the
 * maker changes a level, with nothing to press. Each is read with the file's check in its
 * forgiving form (./own-file.ts, `from: 'browser'`): what the maker can leave half-done is kept,
 * a program that cannot be read is left out, and only a level that is not a level at all is
 * dropped, instead of breaking the page.
 */
import { keptLevel, readOwnLevel } from './own-file';
import { OWN_ID, fingerprint, provedBest, type OwnLevel } from './own-level';
import type { WorkspaceState } from './program';
import { say, type Said } from './said';

export const OWN_LEVELS_KEY = 'matpilot.learn.own.v1';
export const MAX_OWN_LEVELS = 50;

/** The levels in what was stored; those that fail the check are left out. */
export function readOwnLevels(raw: string | null): OwnLevel[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  const list =
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as { levels?: unknown }).levels)
      ? (data as { levels: unknown[] }).levels
      : [];
  const levels: OwnLevel[] = [];
  for (const each of list.slice(0, MAX_OWN_LEVELS)) {
    const read = readOwnLevel(each, 'browser');
    if (read.ok && !levels.some((level) => level.id === read.level.id)) levels.push(read.level);
  }
  return levels;
}

export const ownLevelsText = (levels: readonly OwnLevel[]): string =>
  JSON.stringify({ levels: levels.map(keptLevel) });

/** The list with `level` in it: in its place if it is there, else first. */
export function withOwnLevel(levels: readonly OwnLevel[], level: OwnLevel): OwnLevel[] {
  const index = levels.findIndex((each) => each.id === level.id);
  if (index < 0) return [level, ...levels];
  return levels.map((each, k) => (k === index ? level : each));
}

export const withoutOwnLevel = (levels: readonly OwnLevel[], id: string): OwnLevel[] =>
  levels.filter((each) => each.id !== id);

/**
 * A program as two copies of a level are compared: without its blocks' ids and places, which a link
 * to the level leaves out (../share/level-link.ts). A variable, which has a name, keeps its id: the
 * blocks name it by that.
 */
const plainProgram = (state: WorkspaceState | null): string =>
  JSON.stringify(state, (_, value: unknown) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
    if (typeof (value as { type?: unknown }).type !== 'string' || 'name' in value) return value;
    return Object.fromEntries(
      Object.entries(value).filter(([key]) => key !== 'id' && key !== 'x' && key !== 'y'),
    );
  });

/**
 * Whether two levels are the same level: what decides a pass, the words, and the programs. What
 * another kind of level would use (a question, a guide's steps) says nothing about it.
 */
export function sameLevel(a: OwnLevel, b: OwnLevel): boolean {
  const words = (level: OwnLevel) =>
    JSON.stringify([
      level.title,
      level.kind,
      level.story,
      level.goal,
      level.hints,
      level.madeBy,
      plainProgram(level.program),
      // The versions' names and the question's words (their pieces and answer are in the
      // fingerprint).
      [level.label, ...level.trials.map((version) => version.label)],
      level.kind === 'predict' ? (level.prediction?.question ?? null) : null,
      // A guide's steps are its words (D16); a recording and blocks of your own decide a pass.
      level.kind === 'guide' ? level.steps : [],
    ]);
  return fingerprint(a) === fingerprint(b) && words(a) === words(b);
}

export type Placed =
  | {
      readonly ok: true;
      readonly levels: OwnLevel[];
      readonly level: OwnLevel;
      readonly was: 'same' | 'new' | 'kept-both';
    }
  /** Why not, in English, and to say in the language shown (ADR 0029 step 2d). */
  | { readonly ok: false; readonly message: string; readonly said: Said };

/**
 * The level here with the loaded one's proof when the loaded one is proved by fewer blocks (or it
 * is proved and this one is not): the same level, proved since it was last loaded.
 */
function withBetterProof(here: OwnLevel, loaded: OwnLevel): OwnLevel {
  const theirs = provedBest(loaded);
  const mine = provedBest(here);
  if (theirs === null || (mine !== null && mine <= theirs)) return here;
  return { ...here, solution: loaded.solution, provedFor: loaded.provedFor };
}

/**
 * Where a loaded level goes (D8): the same level as one here (with any id) opens that one, taking
 * the loaded one's proof when it is better; a different level with an id here is kept beside it
 * with `newId`; otherwise it is added. Refused when the list is full.
 */
export function placeLoaded(
  levels: readonly OwnLevel[],
  loaded: OwnLevel,
  newId: () => string,
): Placed {
  const twin =
    levels.find((each) => each.id === loaded.id && sameLevel(each, loaded)) ??
    levels.find((each) => sameLevel(each, loaded));
  if (twin) {
    const level = withBetterProof(twin, loaded);
    return {
      ok: true,
      levels: level === twin ? [...levels] : withOwnLevel(levels, level),
      level,
      was: 'same',
    };
  }
  const here = levels.find((each) => each.id === loaded.id);
  if (levels.length >= MAX_OWN_LEVELS) {
    const said: Said = { key: 'own.full', values: { n: MAX_OWN_LEVELS } };
    return { ok: false, message: say(said), said };
  }
  if (!here) return { ok: true, levels: withOwnLevel(levels, loaded), level: loaded, was: 'new' };
  let id = newId();
  while (!OWN_ID.test(id) || levels.some((each) => each.id === id)) id = newId();
  const level = { ...loaded, id };
  return { ok: true, levels: withOwnLevel(levels, level), level, was: 'kept-both' };
}
