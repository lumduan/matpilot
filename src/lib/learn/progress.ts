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
    if (!isObject(each)) continue;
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

export const levelProgress = (progress: Progress, id: string): LevelProgress =>
  progress.levels[id] ?? NEW_LEVEL;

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
