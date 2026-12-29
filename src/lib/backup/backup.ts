/**
 * One file for everything MatPilot keeps in this browser (ADR 0031, D5): the learners' stars and
 * the programs they left in the levels, the levels made on the Learn pages, the robots, the mats
 * and the paths on them, the program on the Blocks page and the Python on the Program & Monitor
 * page. Settings are not in it, nor the GitHub token or the AI keys, nor which GitHub file a
 * program came from (src/hooks/backupWork.test.ts names every kept thing and why). It sits beside the Learn progress file on the Learn page, for one learner
 * or for all of them, and Restore brings it back on this computer or another.
 *
 * Each part keeps its own file's format inside the backup (a made level's `.matpilot-level.json`,
 * a robot's, a mat's with its PDF or picture, a program's `.matpilot.json`), and restoring reads each part with that file's own
 * reader, so a backup is checked exactly as those files are when they are loaded one by one. A
 * part that does not read is left out and counted, not the whole file.
 *
 * Restoring adds and never deletes: a learner with the same name gets the better of each level
 * (./../learn/progress.ts mergeProgress), and what is already here stays as it is. The Blocks page
 * and the Program & Monitor page hold one program each: the backup's goes in only where nobody's
 * work is (`programPlace`, `pythonPlace`), and otherwise the person is asked.
 */
import {
  DEFAULT_PROGRAM_NAME,
  parseProgramFile,
  serializeProgramFile,
  type ProgramFile,
  type ProgramTabState,
} from '../blocks/program-file';
import type { ProgramMeta } from '../blocks/program-meta';
import { programContents } from '../blocks/starter';
import type { WordKey } from '../i18n/words';
import { readFace, type Face } from '../learn/faces';
import { FIRST_LEARNER, MAX_LEARNERS, keptName, sameName, type Learners } from '../learn/learners';
import { levelFileText, parseLevelFile } from '../learn/own-file';
import type { OwnLevel } from '../learn/own-level';
import { fileSafeName, mergeProgress, readProgress, type Progress } from '../learn/progress';
import type { Said } from '../learn/said';
import { parseMatFile, serializeMatFile, type Mat } from '../mats/mat';
import type { PathItem } from '../mats/path';
import { pathsFor, readPaths } from '../mats/path-edit';
import {
  parseRobotFile,
  sameRobot,
  serializeRobotFile,
  type RobotProfile,
} from '../robots/profile';

export const BACKUP_FILE_FORMAT = 'matpilot-backup';
/**
 * Version 2 (2026-12-23): the programs in it are for the course robot's left colour sensor on port D
 * (../learn/old-ports.ts), which a page from before would run on the other sensor. Version 1 is
 * still read.
 *
 * Version 3 (2026-12-27): the program on the Blocks page and the Python on the Program & Monitor
 * page. A page from before would restore such a file without them and say all went well, so it is
 * told to update instead. A backup with neither is still written as version 2, so those pages can
 * open it (a program file does the same with its robot).
 */
export const BACKUP_FILE_VERSION = 3;
/** The version written when the backup holds no program of those two pages. */
const VERSION_WITHOUT_PROGRAMS = 2;
/** A mat's file can be 150 MB (the Mats page's limit); a backup holds a few. */
export const MAX_BACKUP_FILE_BYTES = 300_000_000;

/** Far more Python than a hub holds: longer than this, it is not a program. */
const MAX_PYTHON_LENGTH = 500_000;

const LEARNER_ID = /^[a-z0-9]{1,24}$/;

/** A learner in a backup: their id on the computer it was made on, their name and progress. */
export interface BackupLearner {
  readonly id: string;
  readonly name: string;
  /** The face they chose, when they did. */
  readonly face?: Face;
  readonly progress: Progress;
}

/** A mat in a backup: its description, the file it was drawn from, and its path's moves. */
export interface BackupMat {
  readonly mat: Mat;
  readonly mediaType: string;
  readonly base64: string;
  readonly path: readonly PathItem[];
}

export interface Backup {
  readonly savedAt: string;
  readonly learners: readonly BackupLearner[];
  readonly ownLevels: readonly OwnLevel[];
  readonly robots: readonly RobotProfile[];
  readonly mats: readonly BackupMat[];
  /** The program on the Blocks page, when it is somebody's work: its name, tabs and robot. */
  readonly program: ProgramFile | null;
  /** The Python on the Program & Monitor page, when it is somebody's work. */
  readonly python: string | null;
  /** Parts of the file that did not read, and were left out. */
  readonly skipped: number;
}

/** The backup's name: `matpilot-backup-2026-12-15.json`, with the learner's name for one. */
export function backupFileName(savedAt: string, learner: string | null = null): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(savedAt)?.[0] ?? 'saved';
  const name = learner === null ? '' : fileSafeName(learner);
  return `matpilot-backup-${name ? `${name}-` : ''}${day}.json`;
}

/** The file's text. A mat's path goes with its mat, whose id may change when it is restored. */
export function backupFileText(backup: Omit<Backup, 'skipped'>): string {
  const part = (text: string): unknown => JSON.parse(text);
  const { program, python } = backup;
  return `${JSON.stringify({
    format: BACKUP_FILE_FORMAT,
    version: program || python !== null ? BACKUP_FILE_VERSION : VERSION_WITHOUT_PROGRAMS,
    savedAt: backup.savedAt,
    learners: backup.learners.map((learner) => ({
      id: learner.id,
      name: learner.name,
      ...(learner.face ? { face: learner.face } : {}),
      progress: {
        ...(learner.progress.last !== undefined ? { last: learner.progress.last } : {}),
        levels: learner.progress.levels,
      },
    })),
    ownLevels: backup.ownLevels.map((level) => part(levelFileText(level, backup.savedAt))),
    robots: backup.robots.map((robot) => part(serializeRobotFile(robot))),
    mats: backup.mats.map((each) => ({
      file: part(serializeMatFile(each.mat, each.base64, each.mediaType)),
      path: each.path,
    })),
    // Its Python is made again from the blocks when it is opened, so none goes in the file.
    ...(program ? { program: part(serializeProgramFile({ ...program, python: [] })) } : {}),
    ...(python !== null ? { python } : {}),
  })}\n`;
}

export type ParsedBackup =
  { readonly ok: true; readonly backup: Backup } | { readonly ok: false; readonly said: Said };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const refuse = (key: WordKey): ParsedBackup => ({ ok: false, said: { key } });

/** A list in the file, or none. */
const listOf = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

/**
 * A backup file, checked part by part with each part's own file reader. Refused when it is not a
 * backup, or was saved by a newer MatPilot.
 */
export function parseBackupFile(text: string): ParsedBackup {
  if (text.length > MAX_BACKUP_FILE_BYTES) return refuse('backup.tooLarge');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return refuse('backup.notJson');
  }
  if (!isObject(data) || data.format !== BACKUP_FILE_FORMAT) return refuse('backup.notBackup');
  if (typeof data.version !== 'number' || data.version > BACKUP_FILE_VERSION) {
    return refuse('backup.newer');
  }
  let skipped = 0;
  const learners: BackupLearner[] = [];
  for (const each of listOf(data.learners)) {
    if (!isObject(each) || !isObject(each.progress) || learners.length >= MAX_LEARNERS) {
      skipped += 1;
      continue;
    }
    const face = readFace(each.face);
    learners.push({
      id: typeof each.id === 'string' && LEARNER_ID.test(each.id) ? each.id : '',
      name: typeof each.name === 'string' ? keptName(each.name) : '',
      ...(face ? { face } : {}),
      progress: readProgress(each.progress),
    });
  }
  const ownLevels: OwnLevel[] = [];
  for (const each of listOf(data.ownLevels)) {
    const read = parseLevelFile(JSON.stringify(each));
    if (read.ok) ownLevels.push(read.level);
    else skipped += 1;
  }
  const robots: RobotProfile[] = [];
  for (const each of listOf(data.robots)) {
    const read = parseRobotFile(JSON.stringify(each));
    if (read.ok) robots.push(read.robot);
    else skipped += 1;
  }
  const mats: BackupMat[] = [];
  for (const each of listOf(data.mats)) {
    const read = isObject(each) ? parseMatFile(JSON.stringify(each.file)) : null;
    if (!read?.ok || !isObject(each)) {
      skipped += 1;
      continue;
    }
    // The path's moves, read as the Mats page reads its own (bad moves left out).
    const path = pathsFor(readPaths(JSON.stringify({ moves: listOf(each.path) })), 'moves');
    mats.push({ mat: read.mat, mediaType: read.mediaType, base64: read.base64, path });
  }
  let program: ProgramFile | null = null;
  if (data.program !== undefined) {
    const read = parseProgramFile(JSON.stringify(data.program), DEFAULT_PROGRAM_NAME);
    if (read.ok) {
      const { name, tabs, savedBy, savedAt, robot } = read;
      program = { name, tabs, savedBy, savedAt, robot };
    } else skipped += 1;
  }
  let python: string | null = null;
  if (data.python !== undefined) {
    if (typeof data.python === 'string' && data.python.length <= MAX_PYTHON_LENGTH) {
      python = data.python;
    } else skipped += 1;
  }
  return {
    ok: true,
    backup: {
      savedAt: typeof data.savedAt === 'string' ? data.savedAt : '',
      learners,
      ownLevels,
      robots,
      mats,
      program,
      python,
      skipped,
    },
  };
}

/** The program the Blocks page keeps now: its tabs, and its name, GitHub file and robot. */
export interface ProgramHere {
  readonly tabs: readonly ProgramTabState[];
  readonly meta: ProgramMeta;
}

/**
 * Whether the Blocks page's program is somebody's work: not the starter program as it comes, nor
 * no blocks at all, unless it was given a name or saved to GitHub.
 */
export const isOwnProgram = (here: ProgramHere): boolean =>
  programContents(here.tabs) === 'own' ||
  here.meta.name !== DEFAULT_PROGRAM_NAME ||
  here.meta.github !== null;

/** The tabs as text, whatever order their parts are kept in and wherever the blocks stand. */
function tabsText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(tabsText).join()}]`;
  if (!isObject(value)) return JSON.stringify(value) ?? '';
  return `{${Object.keys(value)
    .filter((key) => key !== 'x' && key !== 'y')
    .sort()
    .map((key) => `${JSON.stringify(key)}:${tabsText(value[key])}`)
    .join()}}`;
}

/**
 * Where a part goes that a page holds only one of: `put` it there (nobody's work is there), leave
 * it (the `same` is there already), or `ask`, because it would replace somebody's work.
 */
export type Place = 'put' | 'same' | 'ask';

/** What to do with the backup's program, given the one the Blocks page has now (or none). */
export function programPlace(here: ProgramHere | null, from: ProgramFile): Place {
  if (here === null) return 'put';
  if (
    here.meta.name === from.name &&
    sameRobot(here.meta.robot, from.robot) &&
    tabsText(here.tabs) === tabsText(from.tabs)
  ) {
    return 'same';
  }
  return isOwnProgram(here) ? 'ask' : 'put';
}

/** The same for the Program & Monitor page: `here` is the Python there, or null for nobody's. */
export const pythonPlace = (here: string | null, from: string): Place =>
  here === null ? 'put' : here === from ? 'same' : 'ask';

/** What restoring the learners does: who they are now, and each one's progress to keep. */
export interface LearnersRestore {
  readonly learners: Learners;
  /** The progress to keep, by learner id: theirs here and the backup's together, or the backup's. */
  readonly progress: ReadonlyMap<string, Progress>;
  /** Backup learners added to a learner here (the same name). */
  readonly merged: number;
  /** Backup learners added as new learners (or into the one empty learner here). */
  readonly added: number;
  /** Left out: this computer has as many learners as it keeps. */
  readonly left: number;
}

/**
 * The backup's learners brought into this computer's, losing nothing:
 * - a learner with the same name here (or, with no name, the same id and no name) gets the better
 *   of each level, keeping the program left here;
 * - else, when the only learner here is new (no name, nothing played), the backup's takes their
 *   place: restoring on a new computer gives no empty extra learner;
 * - else they are added, as long as there is room.
 * The learner shown stays the one shown.
 */
export function restoreLearners(
  here: Learners,
  progressHere: (id: string) => Progress,
  from: readonly BackupLearner[],
  newId: (taken: readonly string[]) => string,
): LearnersRestore {
  let list = [...here.list];
  const progress = new Map<string, Progress>();
  const mine = (id: string) => progress.get(id) ?? progressHere(id);
  let merged = 0;
  let added = 0;
  let left = 0;
  for (const learner of from) {
    const twin = learner.name.trim()
      ? list.find((each) => sameName(each.name, learner.name))
      : list.find((each) => each.id === learner.id && each.name.trim() === '');
    if (twin) {
      progress.set(twin.id, mergeProgress(mine(twin.id), learner.progress));
      merged += 1;
      continue;
    }
    // With the face they chose; one who has a twin here keeps the face they have here.
    const theirs = { name: learner.name, ...(learner.face ? { face: learner.face } : {}) };
    const only = list.length === 1 ? list[0]! : null;
    if (
      only &&
      only.name.trim() === '' &&
      added === 0 &&
      merged === 0 &&
      Object.keys(mine(only.id).levels).length === 0
    ) {
      list = [{ id: only.id, ...theirs }];
      progress.set(only.id, learner.progress);
      added += 1;
      continue;
    }
    if (list.length >= MAX_LEARNERS) {
      left += 1;
      continue;
    }
    const taken = list.map((each) => each.id);
    const id =
      learner.id && learner.id !== FIRST_LEARNER && !taken.includes(learner.id)
        ? learner.id
        : newId(taken);
    list = [...list, { id, ...theirs }];
    progress.set(id, learner.progress);
    added += 1;
  }
  return { learners: { list, current: here.current }, progress, merged, added, left };
}
