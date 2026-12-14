'use client';

import {
  backupFileName,
  backupFileText,
  restoreLearners,
  type Backup,
  type BackupLearner,
  type BackupMat,
} from '@/lib/backup/backup';
import { currentLearner, newLearnerId, progressKey } from '@/lib/learn/learners';
import { NO_PROGRESS, readProgress, type Progress } from '@/lib/learn/progress';
import { pathsFor } from '@/lib/mats/path-edit';
import { fromBase64, toBase64 } from '@/lib/mats/picture';
import { listMats, matFiles, saveMat } from '@/lib/mats/store';
import { keepText, keepWatch } from '@/lib/storage/keep';
import { keepLearners, storedLearners } from './useLearners';
import { keepMatPath, storedPaths } from './useMatPath';
import { drawPicture, isPdf } from './useMats';
import { importOwnLevel, storedOwnLevels } from './useOwnLevels';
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
      progress: storedProgress(learner.id),
    })),
    ownLevels: storedOwnLevels(),
    robots: storedRobots(),
    mats: await storedMats(),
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
  /** Made levels, robots and mats added. */
  readonly added: number;
  /** Already here, so kept as they are. */
  readonly same: number;
  /** Paths put back on their mats. */
  readonly paths: number;
  /** Parts that could not be read or kept. */
  readonly failed: number;
}

/**
 * Brings a backup back, losing nothing here (ADR 0031, D5): learners merged or added, levels
 * placed as a loaded level is (their proof run again), robots as a loaded robot is, mats added
 * unless a mat with the same id is here, and a mat's path put back when its mat here has none.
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

  return {
    merged: learners.merged,
    learners: learners.added,
    learnersLeft: learners.left,
    added,
    same,
    paths,
    failed,
  };
}
