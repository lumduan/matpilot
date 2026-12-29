'use client';

import {
  backupFileName,
  backupFileText,
  isOwnProgram,
  programPlace,
  pythonPlace,
  restoreLearners,
  type Backup,
  type BackupLearner,
  type BackupMat,
  type ProgramHere,
} from '@/lib/backup/backup';
import { programFileName, serializeProgramFile, type ProgramFile } from '@/lib/blocks/program-file';
import { fromBackupData } from '@/lib/learn/from-learn';
import { currentLearner, newLearnerId, progressKey } from '@/lib/learn/learners';
import { NO_PROGRESS, readProgress, type Progress } from '@/lib/learn/progress';
import { pathsFor } from '@/lib/mats/path-edit';
import { fromBase64, toBase64 } from '@/lib/mats/picture';
import { listMats, matFiles, saveMat } from '@/lib/mats/store';
import { keepText, keepWatch } from '@/lib/storage/keep';
import { downloadTextFile } from './downloadFile';
import { keepBlocksProgram, readSavedMeta, readSavedProgram } from './useBlocksEditor';
import { sendFromLearn } from './useIncomingBlocks';
import { keepLearners, storedLearners } from './useLearners';
import { keepMatPath, storedPaths } from './useMatPath';
import { drawPicture, isPdf } from './useMats';
import { importOwnLevel, storedOwnLevels } from './useOwnLevels';
import { saveProgramForEditor, storedOwnSource } from './useProgramRunner';
import { restoreRobots, storedRobots } from './useRobots';

/**
 * Making and restoring the backup of everything (ADR 0031, D5), loaded by `useBackup` only when
 * Back up everything or Restore is pressed: it reads every store, and a restore may draw a mat's
 * PDF.
 */

/** A learner's progress as this browser keeps it. */
function storedProgress(id: string): Progress {
  try {
    const saved = window.localStorage.getItem(progressKey(id));
    return saved === null ? NO_PROGRESS : readProgress(JSON.parse(saved));
  } catch {
    return NO_PROGRESS;
  }
}

/** The mats kept here, with their files; none where IndexedDB cannot be opened. */
async function storedMats(): Promise<BackupMat[]> {
  const paths = storedPaths();
  let mats: Awaited<ReturnType<typeof listMats>> = [];
  try {
    mats = await listMats();
  } catch {
    return [];
  }
  const out: BackupMat[] = [];
  for (const mat of mats) {
    const files = await matFiles(mat.id);
    if (!files) continue;
    out.push({
      mat,
      mediaType: files.source.type || (mat.source.kind === 'pdf' ? 'application/pdf' : 'image/png'),
      base64: await toBase64(files.source),
      path: pathsFor(paths, mat.id),
    });
  }
  return out;
}

/** The program the Blocks page keeps, or null before its first visit. */
function storedProgram(): ProgramHere | null {
  const saved = readSavedProgram();
  return saved && { tabs: saved.tabs, meta: readSavedMeta() };
}

/**
 * The Blocks page's program as the backup holds it, when it is somebody's work. Which GitHub file
 * it came from stays here: a program file does not say either.
 */
function ownProgram(savedAt: string): ProgramFile | null {
  const here = storedProgram();
  if (!here || !isOwnProgram(here)) return null;
  const { name, robot } = here.meta;
  return { name, tabs: here.tabs, savedBy: '', savedAt, robot };
}

/** The backup's file: the learner shown, or every learner, and everything else kept here. */
export async function makeBackup(
  scope: 'current' | 'all',
): Promise<{ readonly fileName: string; readonly text: string }> {
  const learners = storedLearners();
  const current = currentLearner(learners);
  const chosen = scope === 'all' ? learners.list : [current];
  const savedAt = new Date().toISOString();
  const text = backupFileText({
    savedAt,
    learners: chosen.map((learner): BackupLearner => ({
      id: learner.id,
      name: learner.name,
      ...(learner.face ? { face: learner.face } : {}),
      progress: storedProgress(learner.id),
    })),
    ownLevels: storedOwnLevels(),
    robots: storedRobots(),
    mats: await storedMats(),
    program: ownProgram(savedAt),
    python: storedOwnSource(),
  });
  return {
    fileName: backupFileName(savedAt, chosen.length === 1 ? current.name : null),
    text,
  };
}

/** What a restore did, part by part. */
export interface RestoreReport {
  /** Backup learners added to the learner here with the same name. */
  readonly merged: number;
  /** Backup learners added as learners. */
  readonly learners: number;
  /** Backup learners left out: this computer has as many as it keeps. */
  readonly learnersLeft: number;
  /** Made levels, robots, mats and the two pages' programs added. */
  readonly added: number;
  /** Already here, so kept as they are. */
  readonly same: number;
  /** Paths put back on their mats. */
  readonly paths: number;
  /** The program now on the Blocks page, by its name; null when none was put there. */
  readonly programPut: string | null;
  /** The backup's program when the Blocks page has one of its own: the person is asked. */
  readonly programWaits: ProgramFile | null;
  /** Whether the backup's Python was put on the Program & Monitor page. */
  readonly pythonPut: boolean;
  /** The backup's Python when the Program & Monitor page has a program of its own. */
  readonly pythonWaits: string | null;
  /** Parts that could not be read or kept. */
  readonly failed: number;
}

/**
 * Brings a backup back, losing nothing here (ADR 0031, D5): learners merged or added, levels
 * placed as a loaded level is (their proof run again), robots as a loaded robot is, mats added
 * unless a mat with the same id is here, and a mat's path put back when its mat here has none.
 * The Blocks page's program and the Program & Monitor page's Python go in where nobody's work is;
 * else they are given back in the report, for the person to choose.
 * `onStep` hears how far it has got.
 */
export async function restoreBackup(
  backup: Backup,
  onStep: (done: number, total: number) => void = () => undefined,
): Promise<RestoreReport> {
  const total = 1 + backup.ownLevels.length + 1 + backup.mats.length;
  let done = 0;
  const step = () => onStep((done += 1), total);
  let added = 0;
  let same = 0;
  let paths = 0;
  let failed = backup.skipped;

  // The learners: their progress first, then who they are.
  const here = storedLearners();
  const learners = restoreLearners(here, storedProgress, backup.learners, newLearnerId);
  for (const [id, progress] of learners.progress) {
    if (!keepText(progressKey(id), JSON.stringify(progress), 'progress')) failed += 1;
  }
  keepLearners(learners.learners);
  // The Learn map reads the learner's progress again (this tab hears no storage event of its own).
  window.dispatchEvent(new StorageEvent('storage', { key: progressKey(here.current) }));
  step();

  for (const level of backup.ownLevels) {
    const imported = await importOwnLevel(level);
    if (!imported.ok) failed += 1;
    else if (imported.was === 'same') same += 1;
    else added += 1;
    step();
  }

  const robots = restoreRobots(backup.robots);
  added += robots;
  same += backup.robots.length - robots;
  step();

  let matsHere: Set<string>;
  try {
    matsHere = new Set((await listMats()).map((mat) => mat.id));
  } catch {
    matsHere = new Set();
  }
  const pathsHere = storedPaths();
  for (const each of backup.mats) {
    const putPath = () => {
      if (each.path.length === 0 || pathsFor(pathsHere, each.mat.id).length > 0) return;
      keepMatPath(each.mat.id, each.path);
      paths += 1;
    };
    if (matsHere.has(each.mat.id)) {
      same += 1;
      putPath();
      step();
      continue;
    }
    try {
      const source = fromBase64(each.base64, each.mediaType);
      if (each.mat.source.kind === 'pdf' && !isPdf(source)) throw new Error('not a PDF');
      await saveMat(each.mat, { source, picture: await drawPicture(source, each.mat) });
      keepWatch.kept('mats');
      added += 1;
      putPath();
    } catch {
      failed += 1;
    }
    step();
  }

  const { program, python } = backup;
  const programTo = program && programPlace(storedProgram(), program);
  const programPut = programTo === 'put' && keepBlocksProgram(program!);
  const pythonTo = python === null ? null : pythonPlace(storedOwnSource(), python);
  const pythonPut = pythonTo === 'put' && saveProgramForEditor(python!);
  for (const [to, put] of [
    [programTo, programPut],
    [pythonTo, pythonPut],
  ] as const) {
    if (to === 'same') same += 1;
    else if (put) added += 1;
    else if (to === 'put') failed += 1;
  }

  return {
    merged: learners.merged,
    learners: learners.added,
    learnersLeft: learners.left,
    added,
    same,
    paths,
    programPut: programPut ? program!.name : null,
    programWaits: programTo === 'ask' ? program : null,
    pythonPut,
    pythonWaits: pythonTo === 'ask' ? python : null,
    failed,
  };
}

/** Hands a backup's program to the Blocks page, which asks before it opens it there. */
export const handToBlocks = (file: ProgramFile): boolean => {
  const data = fromBackupData(file);
  return data !== null && sendFromLearn(data);
};

/** Downloads a backup's program as its own file, for Load on the Blocks page; gives its name, or null. */
export function saveAsProgramFile(file: ProgramFile): string | null {
  const fileName = programFileName(file.name);
  return downloadTextFile(fileName, serializeProgramFile({ ...file, python: [] }))
    ? fileName
    : null;
}

/** Downloads a backup's Python as a file; gives its name, or null. */
export function saveAsPythonFile(source: string): string | null {
  const fileName = 'matpilot-program.py';
  return downloadTextFile(fileName, source) ? fileName : null;
}
