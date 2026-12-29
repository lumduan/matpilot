'use client';

import { useCallback } from 'react';
import type { Backup, ParsedBackup } from '@/lib/backup/backup';
import type { ProgramFile } from '@/lib/blocks/program-file';
import type { RestoreReport } from './backupWork';
import { downloadTextFile } from './downloadFile';

/**
 * Back up everything and Restore, on the Learn page (ADR 0031, D5). The file's format and its
 * checks are src/lib/backup/backup.ts; the stores are read and written by ./backupWork.ts. Both
 * load only when a button is pressed, so the Learn map carries neither.
 */
export function useBackup() {
  /** Downloads the backup; gives the file's name, or null when no file can be saved here. */
  const save = useCallback(async (scope: 'current' | 'all'): Promise<string | null> => {
    const { makeBackup } = await import('./backupWork');
    const { fileName, text } = await makeBackup(scope);
    return downloadTextFile(fileName, text) ? fileName : null;
  }, []);

  /** Reads a chosen file as a backup, checked part by part; refused when it is not one. */
  const inspect = useCallback(async (file: File): Promise<ParsedBackup> => {
    const { MAX_BACKUP_FILE_BYTES, parseBackupFile } = await import('@/lib/backup/backup');
    if (file.size > MAX_BACKUP_FILE_BYTES) return { ok: false, said: { key: 'backup.tooLarge' } };
    let text: string;
    try {
      text = await file.text();
    } catch {
      return { ok: false, said: { key: 'learn.unreadable' } };
    }
    return parseBackupFile(text);
  }, []);

  const restore = useCallback(
    async (backup: Backup, onStep: (done: number, total: number) => void) => {
      const { restoreBackup } = await import('./backupWork');
      return restoreBackup(backup, onStep);
    },
    [],
  );

  /** Hands the backup's program to the Blocks page, which asks before it opens it. */
  const handToBlocks = useCallback(
    async (file: ProgramFile) => (await import('./backupWork')).handToBlocks(file),
    [],
  );
  /** Saves the backup's program, or its Python, as a file of its own; gives the file's name. */
  const saveProgram = useCallback(
    async (file: ProgramFile) => (await import('./backupWork')).saveAsProgramFile(file),
    [],
  );
  const savePython = useCallback(
    async (source: string) => (await import('./backupWork')).saveAsPythonFile(source),
    [],
  );

  return { save, inspect, restore, handToBlocks, saveProgram, savePython };
}

export type { RestoreReport };
