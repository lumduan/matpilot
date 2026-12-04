/**
 * How far a child has got in the Learn course (ADR 0022): each level's best stars and its latest
 * program, kept in this browser only. Nothing is sent anywhere; no account is needed.
 */
import type { WorkspaceState } from './program';

export const PROGRESS_KEY = 'matpilot.learn.progress.v1';

export interface LevelProgress {
  readonly passed: boolean;
  /** The best stars so far, 0 to 3. */
  readonly stars: number;
  /** The blocks in the best passing program; `null` before a pass. */
  readonly blocks: number | null;
  /** The program as last left in the level, to carry on from. */
  readonly program: WorkspaceState | null;
}

export interface Progress {
  readonly levels: Readonly<Record<string, LevelProgress>>;
}

export const NO_PROGRESS: Progress = { levels: {} };

const NEW_LEVEL: LevelProgress = { passed: false, stars: 0, blocks: null, program: null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Progress from what was stored, keeping what makes sense and dropping the rest. */
export function readProgress(value: unknown): Progress {
  if (!isObject(value) || !isObject(value.levels)) return NO_PROGRESS;
  const levels: Record<string, LevelProgress> = {};
  for (const [id, each] of Object.entries(value.levels)) {
    // No level is called what every object has ("constructor", "__proto__"): a file's would
    // read as a level's progress, or change the object's prototype.
    if (!isObject(each) || id in Object.prototype) continue;
    const stars =
      typeof each.stars === 'number' ? Math.max(0, Math.min(3, Math.round(each.stars))) : 0;
    levels[id] = {
      passed: each.passed === true,
      stars,
      blocks: typeof each.blocks === 'number' && Number.isFinite(each.blocks) ? each.blocks : null,
      program: isObject(each.program) ? (each.program as WorkspaceState) : null,
    };
  }
  return { levels };
}

/** A level's progress, by the level's own key only: never something every object has. */
export const levelProgress = (progress: Progress, id: string): LevelProgress =>
  Object.hasOwn(progress.levels, id) ? progress.levels[id]! : NEW_LEVEL;

/** The program left in a level. */
export function withProgram(progress: Progress, id: string, program: WorkspaceState): Progress {
  return {
    levels: { ...progress.levels, [id]: { ...levelProgress(progress, id), program } },
  };
}

/** A passing run: the best stars stay, and the fewest blocks with them. */
export function withPass(progress: Progress, id: string, stars: number, blocks: number): Progress {
  const was = levelProgress(progress, id);
  const better = stars > was.stars || (stars === was.stars && (was.blocks ?? Infinity) > blocks);
  return {
    levels: {
      ...progress.levels,
      [id]: {
        ...was,
        passed: true,
        stars: Math.max(was.stars, stars),
        blocks: better ? blocks : was.blocks,
      },
    },
  };
}

/** The first level, in the course's order, not yet passed: where to carry on. */
export function nextToDo(progress: Progress, ids: readonly string[]): string | null {
  return ids.find((id) => !levelProgress(progress, id).passed) ?? null;
}

/** A progress file, to keep it safe or carry it to another computer (ADR 0022). */
export const PROGRESS_FILE_FORMAT = 'matpilot-learn-progress';
export const PROGRESS_FILE_NAME = 'matpilot-learn-progress.json';
/** Larger than any real progress file (a program per level). */
export const MAX_PROGRESS_FILE_BYTES = 5_000_000;

export function progressFileText(progress: Progress, savedAt: string): string {
  return `${JSON.stringify(
    { format: PROGRESS_FILE_FORMAT, version: 1, savedAt, levels: progress.levels },
    null,
    2,
  )}\n`;
}

export type ParsedProgressFile =
  | { readonly ok: true; readonly progress: Progress }
  | { readonly ok: false; readonly message: string };

export function parseProgressFile(text: string): ParsedProgressFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, message: 'This file is not a Learn progress file (it is not JSON).' };
  }
  if (!isObject(data) || data.format !== PROGRESS_FILE_FORMAT) {
    return { ok: false, message: 'This file is not a Learn progress file.' };
  }
  if (typeof data.version !== 'number' || data.version > 1) {
    return {
      ok: false,
      message:
        'This file was saved by a newer MatPilot. Reload the page to update, then try again.',
    };
  }
  return { ok: true, progress: readProgress(data) };
}

/**
 * This browser's progress and a file's together, losing nothing: for each level the best stars
 * (with the fewer blocks when the stars are the same), passed if either passed, and the program
 * left in this browser, or the file's when this browser has none.
 */
export function mergeProgress(mine: Progress, theirs: Progress): Progress {
  const levels: Record<string, LevelProgress> = { ...mine.levels };
  for (const [id, other] of Object.entries(theirs.levels)) {
    const own = Object.hasOwn(mine.levels, id) ? mine.levels[id] : undefined;
    if (!own) {
      levels[id] = other;
      continue;
    }
    const stars = Math.max(own.stars, other.stars);
    const candidates = [own, other].filter((each) => each.stars === stars && each.blocks !== null);
    const blocks = candidates.length
      ? Math.min(...candidates.map((each) => each.blocks!))
      : (own.blocks ?? other.blocks);
    levels[id] = {
      passed: own.passed || other.passed,
      stars,
      blocks,
      program: own.program ?? other.program,
    };
  }
  return { levels };
}

/** How many levels are passed. */
export const passedCount = (progress: Progress): number =>
  Object.values(progress.levels).filter((each) => each.passed).length;

/** A unit's results, for its certificate (ADR 0022): done when every level is passed. */
export interface UnitResult {
  readonly passed: number;
  readonly levels: number;
  readonly stars: number;
  /** Three for every level. */
  readonly most: number;
  readonly done: boolean;
}

export function unitResult(progress: Progress, ids: readonly string[]): UnitResult {
  const mine = ids.map((id) => levelProgress(progress, id));
  const passed = mine.filter((each) => each.passed).length;
  return {
    passed,
    levels: ids.length,
    stars: mine.reduce((sum, each) => sum + (each.passed ? each.stars : 0), 0),
    most: ids.length * 3,
    done: ids.length > 0 && passed === ids.length,
  };
}

/** Where the name on the certificates is kept, in this browser only. */
export const NAME_KEY = 'matpilot.learn.name.v1';
export const MAX_NAME_LENGTH = 40;
