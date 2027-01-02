/**
 * How far a child has got in the Learn course (ADR 0022): each level's best stars and its latest
 * program, kept in this browser only. Nothing is sent anywhere; no account is needed.
 */
import { keptProgram, readKeptProgram } from './old-ports';
import type { Judgement } from './ai-answer';
import type { WorkspaceState } from './program';
import type { Said } from './said';

export const PROGRESS_KEY = 'matpilot.learn.progress.v1';

/**
 * Where the name on the certificates was kept, in this browser only, before learners (ADR 0031):
 * the first learner's name comes from it.
 */
export const NAME_KEY = 'matpilot.learn.name.v1';
export const MAX_NAME_LENGTH = 40;

export interface LevelProgress {
  readonly passed: boolean;
  /** The best stars so far, 0 to 3. */
  readonly stars: number;
  /** The blocks in the best passing program; `null` before a pass. */
  readonly blocks: number | null;
  /** The program as last left in the level, to carry on from. */
  readonly program: WorkspaceState | null;
  /**
   * Watch how to pass, under the level's goal (./watch.ts): shown (`open`) or put away
   * (`closed`). Absent until it is first shown. A run that does not pass shows it, and it stays
   * shown on this level until the child puts it away.
   */
  readonly watch?: WatchShown;
  /**
   * What the learner said of a judge level's AI answer, once the robot has shown who was right
   * (./ai-answer.ts). Absent until then: the level asks before it runs.
   */
  readonly judged?: Judgement;
  /**
   * Why the program works, in the learner's own words: asked after a pass that came after the
   * thinking helper's questions (ADR 0039). Absent when nothing is written.
   */
  readonly reason?: string;
}

/** The longest `LevelProgress.reason`: a few sentences. */
export const MAX_REASON_LENGTH = 400;

/** Watch how to pass on a level: shown, or put away (`LevelProgress.watch`). */
export type WatchShown = 'open' | 'closed';

export interface Progress {
  readonly levels: Readonly<Record<string, LevelProgress>>;
  /**
   * The level last played (run, or passed), where Carry on starts from (ADR 0031, D1). Absent
   * before anything is played, and in progress kept before 2026-12-15.
   */
  readonly last?: string;
}

export const NO_PROGRESS: Progress = { levels: {} };

const NEW_LEVEL: LevelProgress = { passed: false, stars: 0, blocks: null, program: null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Progress from what was stored, keeping what makes sense and dropping the rest. A program from
 * before 2026-12-23 is changed over to the course robot's ports of now (./old-ports.ts).
 */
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
      program: isObject(each.program) ? readKeptProgram(each.program as WorkspaceState) : null,
      ...(each.watch === 'open' || each.watch === 'closed' ? { watch: each.watch } : {}),
      ...(each.judged === 'yes' || each.judged === 'no' ? { judged: each.judged } : {}),
      ...(typeof each.reason === 'string' && each.reason !== ''
        ? { reason: each.reason.slice(0, MAX_REASON_LENGTH) }
        : {}),
    };
  }
  return typeof value.last === 'string' &&
    value.last.length > 0 &&
    !(value.last in Object.prototype)
    ? { levels, last: value.last }
    : { levels };
}

/** A level's progress, by the level's own key only: never something every object has. */
export const levelProgress = (progress: Progress, id: string): LevelProgress =>
  Object.hasOwn(progress.levels, id) ? progress.levels[id]! : NEW_LEVEL;

/** The program left in a level. */
export function withProgram(progress: Progress, id: string, program: WorkspaceState): Progress {
  return {
    ...progress,
    levels: {
      ...progress.levels,
      [id]: { ...levelProgress(progress, id), program: keptProgram(program) },
    },
  };
}

/** Watch how to pass shown or put away on a level (`LevelProgress.watch`). */
export function withWatch(progress: Progress, id: string, watch: WatchShown): Progress {
  const was = levelProgress(progress, id);
  if (was.watch === watch) return progress;
  return { ...progress, levels: { ...progress.levels, [id]: { ...was, watch } } };
}

/** What the learner said of a judge level's AI answer (`LevelProgress.judged`). */
export function withJudged(progress: Progress, id: string, judged: Judgement): Progress {
  const was = levelProgress(progress, id);
  if (was.judged === judged) return progress;
  return { ...progress, levels: { ...progress.levels, [id]: { ...was, judged } } };
}

/** Why the program works, in the learner's own words (`LevelProgress.reason`); '' takes it away. */
export function withReason(progress: Progress, id: string, reason: string): Progress {
  const { reason: before = '', ...was } = levelProgress(progress, id);
  const next = reason.slice(0, MAX_REASON_LENGTH);
  if (before === next) return progress;
  return {
    ...progress,
    levels: { ...progress.levels, [id]: next === '' ? was : { ...was, reason: next } },
  };
}

/** A day's level's id (./today.ts, ADR 0055), with its date. */
const DAYS_LEVEL = /^today-(\d{4}-\d{2}-\d{2})$/;
/** The programs left in the last days' levels are kept this long. */
const DAYS_KEPT = 7;

/**
 * Progress without the programs of the days' levels that are a week older than this one: a
 * level a day would fill the browser's room for a child's work. What was passed, and with how many
 * stars, is kept.
 */
function withoutOldDays(progress: Progress, day: string): Progress {
  const oldest = new Date(Date.parse(`${day}T00:00:00Z`) - (DAYS_KEPT - 1) * 86_400_000);
  if (Number.isNaN(oldest.getTime())) return progress;
  const from = oldest.toISOString().slice(0, 10);
  const old = Object.entries(progress.levels).filter(
    ([id, each]) => each.program !== null && (DAYS_LEVEL.exec(id)?.[1] ?? from) < from,
  );
  if (old.length === 0) return progress;
  const emptied = old.map(([id, each]) => [id, { ...each, program: null }] as const);
  return { ...progress, levels: { ...progress.levels, ...Object.fromEntries(emptied) } };
}

/**
 * The level last played, where Carry on goes on from. A day's level is beside the course: after it,
 * Carry on still goes on from the course's level played last.
 */
export function withPlayed(progress: Progress, id: string): Progress {
  const day = DAYS_LEVEL.exec(id)?.[1];
  if (day !== undefined) return withoutOldDays(progress, day);
  return progress.last === id ? progress : { ...progress, last: id };
}

/** A passing run: the best stars stay, and the fewest blocks with them. */
export function withPass(progress: Progress, id: string, stars: number, blocks: number): Progress {
  const was = levelProgress(progress, id);
  const better = stars > was.stars || (stars === was.stars && (was.blocks ?? Infinity) > blocks);
  return {
    // A day's level is beside the course (`withPlayed`): passed, it leaves Carry on where it was.
    ...(DAYS_LEVEL.test(id) ? progress : { last: id }),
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

/**
 * Where Start and Carry on go (ADR 0031, D1), from the course's levels in order and those of its
 * optional units (unit 0, Build your robot, which needs the real robot):
 * - the level last played, when it is not passed yet: the child was in the middle of it;
 * - else the first level after it not yet passed;
 * - else, and when nothing has been played, the first level not yet passed, from the start.
 * An optional unit's level is chosen only after the last one played was in it: Start begins at
 * level 1-1, and Carry on never goes back to the real-robot levels. A level for the real robot
 * inside a unit (`robot`) comes up once, in its turn, and holds nobody there: a child without a
 * robot goes on (ADR 0031, D17). `null` when every level is passed.
 */
export function nextToDo(
  progress: Progress,
  ids: readonly string[],
  optional: ReadonlySet<string> = new Set(),
  robot: ReadonlySet<string> = new Set(),
): string | null {
  const open = (id: string) => !levelProgress(progress, id).passed;
  const last = progress.last;
  const at = last === undefined ? -1 : ids.indexOf(last);
  if (at >= 0 && last !== undefined) {
    if (open(last) && !robot.has(last)) return last;
    const inOptional = optional.has(last);
    const after = ids.slice(at + 1).find((id) => open(id) && (inOptional || !optional.has(id)));
    if (after) return after;
  }
  return ids.find((id) => open(id) && !optional.has(id)) ?? null;
}

/**
 * Where a project's own Start or Carry on goes (ADR 0033 D4): the course's rule (`nextToDo`) over
 * the project's levels, and whether the learner has begun the project, so the button says Carry
 * on, not Start. `next` is `null` when every level is passed.
 */
export function projectNextToDo(
  progress: Progress,
  ids: readonly string[],
  robot: ReadonlySet<string> = new Set(),
): { readonly next: string | null; readonly begun: boolean } {
  const begun =
    ids.some((id) => levelProgress(progress, id).passed) ||
    (progress.last !== undefined && ids.includes(progress.last));
  return { next: nextToDo(progress, ids, new Set(), robot), begun };
}

/** A progress file, to keep it safe or carry it to another computer (ADR 0022). */
export const PROGRESS_FILE_FORMAT = 'matpilot-learn-progress';
/**
 * Version 2 (2026-12-23): its programs are for the course robot's left colour sensor on port D
 * (./old-ports.ts), which a page from before would run on the other sensor. Version 1 is still read.
 */
export const PROGRESS_FILE_VERSION = 2;
export const PROGRESS_FILE_NAME = 'matpilot-learn-progress.json';
/** Larger than any real progress file (a program per level). */
export const MAX_PROGRESS_FILE_BYTES = 5_000_000;

/**
 * A name made safe for a file name, as a program's is (../blocks/program-file.ts): no path
 * separators, characters Windows refuses or control characters, no leading dots. Letters in any
 * script (Thai too) and spaces stay.
 */
export const fileSafeName = (name: string): string =>
  Array.from(
    name
      .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .trim(),
  )
    .slice(0, MAX_NAME_LENGTH)
    .join('')
    .trim();

/** The progress file's name: the learner's in it, when they have one (ADR 0031, D4). */
export function progressFileName(learner: string): string {
  const name = fileSafeName(learner);
  return name ? `matpilot-learn-progress-${name}.json` : PROGRESS_FILE_NAME;
}

/** The file's text; `learner` names whose progress it is (ADR 0031, D4), when they have a name. */
export function progressFileText(progress: Progress, savedAt: string, learner = ''): string {
  const name = learner.trim().slice(0, MAX_NAME_LENGTH);
  return `${JSON.stringify(
    {
      format: PROGRESS_FILE_FORMAT,
      version: PROGRESS_FILE_VERSION,
      savedAt,
      ...(name ? { learner: name } : {}),
      ...(progress.last !== undefined ? { last: progress.last } : {}),
      levels: progress.levels,
    },
    null,
    2,
  )}\n`;
}

export type ParsedProgressFile =
  | {
      readonly ok: true;
      readonly progress: Progress;
      /** Whose progress it is, when the file says (ADR 0031, D4); '' when it does not. */
      readonly learner: string;
    }
  /** Why not, to say in the language shown (ADR 0029). */
  | { readonly ok: false; readonly said: Said };

export function parseProgressFile(text: string): ParsedProgressFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, said: { key: 'learn.progressFile.notJson' } };
  }
  if (!isObject(data) || data.format !== PROGRESS_FILE_FORMAT) {
    return { ok: false, said: { key: 'learn.progressFile.notProgress' } };
  }
  if (typeof data.version !== 'number' || data.version > PROGRESS_FILE_VERSION) {
    return { ok: false, said: { key: 'learn.progressFile.newer' } };
  }
  return {
    ok: true,
    progress: readProgress(data),
    learner: typeof data.learner === 'string' ? data.learner.trim().slice(0, MAX_NAME_LENGTH) : '',
  };
}

/**
 * This browser's progress and a file's together, losing nothing: for each level the best stars
 * (with the fewer blocks when the stars are the same), passed if either passed, and the program
 * left in this browser, or the file's when this browser has none (and Watch how to pass, and what
 * was said of an AI's answer, as they are here, or as the file has them).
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
    const watch = own.watch ?? other.watch;
    const judged = own.judged ?? other.judged;
    const reason = own.reason ?? other.reason;
    levels[id] = {
      passed: own.passed || other.passed,
      stars,
      blocks,
      program: own.program ?? other.program,
      ...(watch ? { watch } : {}),
      ...(judged ? { judged } : {}),
      ...(reason ? { reason } : {}),
    };
  }
  const last = mine.last ?? theirs.last;
  return last === undefined ? { levels } : { levels, last };
}

/**
 * A level's id as the course and the projects write it, a group and a number (`moves-7`); a level
 * made on the page has eight letters or digits there (`own-…`).
 */
export const COURSE_LEVEL = /^([a-z]+(?:-[a-z]+)*)-([1-9]\d?)$/;

/** Whether a level of the course or a project is passed: what a stars link has to take along. */
export const hasCourseStars = (progress: Progress): boolean =>
  Object.entries(progress.levels).some(([id, level]) => level.passed && COURSE_LEVEL.test(id));

/** How many levels are passed. */
export const passedCount = (progress: Progress): number =>
  Object.values(progress.levels).filter((each) => each.passed).length;

/** The results of some levels: a unit's count, or its certificate's (`certificateResult`). */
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

/**
 * The levels a certificate is for (ADR 0031, D17): every level on the screen, and those of the real
 * robot that are done. A child without a robot earns it too; the building unit, which has no
 * others, takes them all.
 */
export function certificateLevels<T extends { readonly id: string; readonly kind: string }>(
  progress: Progress,
  levels: readonly T[],
): readonly T[] {
  if (levels.every((level) => level.kind === 'guide')) return levels;
  return levels.filter(
    (level) => level.kind !== 'guide' || levelProgress(progress, level.id).passed,
  );
}

/** A unit's or a project's certificate: earned or not, and the stars on it. */
export const certificateResult = (
  progress: Progress,
  levels: readonly { readonly id: string; readonly kind: string }[],
): UnitResult =>
  unitResult(
    progress,
    certificateLevels(progress, levels).map((level) => level.id),
  );
