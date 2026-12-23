/**
 * One file for everything MatPilot keeps in this browser (ADR 0031, D5): the learners' stars and
 * the programs they left in the levels, the levels made on the Learn pages, the robots, the mats
 * and the paths on them. It sits beside the Learn progress file on the Learn page, for one learner
 * or for all of them, and Restore brings it back on this computer or another.
 *
 * Each part keeps its own file's format inside the backup (a made level's `.matpilot-level.json`,
 * a robot's, a mat's with its PDF or picture), and restoring reads each part with that file's own
 * reader, so a backup is checked exactly as those files are when they are loaded one by one. A
 * part that does not read is left out and counted, not the whole file.
 *
 * Restoring adds and never deletes: a learner with the same name gets the better of each level
 * (./../learn/progress.ts mergeProgress), and what is already here stays as it is.
 */
import type { WordKey } from '../i18n/words';
import { FIRST_LEARNER, MAX_LEARNERS, keptName, sameName, type Learners } from '../learn/learners';
import { levelFileText, parseLevelFile } from '../learn/own-file';
import type { OwnLevel } from '../learn/own-level';
import { fileSafeName, mergeProgress, readProgress, type Progress } from '../learn/progress';
import type { Said } from '../learn/said';
import { parseMatFile, serializeMatFile, type Mat } from '../mats/mat';
import type { PathItem } from '../mats/path';
import { pathsFor, readPaths } from '../mats/path-edit';
import { parseRobotFile, serializeRobotFile, type RobotProfile } from '../robots/profile';

export const BACKUP_FILE_FORMAT = 'matpilot-backup';
/**
 * Version 2 (2026-12-23): the programs in it are for the course robot's left colour sensor on port D
 * (../learn/old-ports.ts), which a page from before would run on the other sensor. Version 1 is
 * still read.
 */
export const BACKUP_FILE_VERSION = 2;
/** A mat's file can be 150 MB (the Mats page's limit); a backup holds a few. */
export const MAX_BACKUP_FILE_BYTES = 300_000_000;

const LEARNER_ID = /^[a-z0-9]{1,24}$/;

/** A learner in a backup: their id on the computer it was made on, their name and progress. */
export interface BackupLearner {
  readonly id: string;
  readonly name: string;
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
  return `${JSON.stringify({
    format: BACKUP_FILE_FORMAT,
    version: BACKUP_FILE_VERSION,
    savedAt: backup.savedAt,
    learners: backup.learners.map((learner) => ({
      id: learner.id,
      name: learner.name,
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
    learners.push({
      id: typeof each.id === 'string' && LEARNER_ID.test(each.id) ? each.id : '',
      name: typeof each.name === 'string' ? keptName(each.name) : '',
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
  return {
    ok: true,
    backup: {
      savedAt: typeof data.savedAt === 'string' ? data.savedAt : '',
      learners,
      ownLevels,
      robots,
      mats,
      skipped,
    },
  };
}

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
    const only = list.length === 1 ? list[0]! : null;
    if (
      only &&
      only.name.trim() === '' &&
      added === 0 &&
      merged === 0 &&
      Object.keys(mine(only.id).levels).length === 0
    ) {
      list = [{ id: only.id, name: learner.name }];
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
    list = [...list, { id, name: learner.name }];
    progress.set(id, learner.progress);
    added += 1;
  }
  return { learners: { list, current: here.current }, progress, merged, added, left };
}
