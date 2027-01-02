'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { levelFileName, levelFileText, parseLevelFile } from '@/lib/learn/own-file';
import { isProved, newOwnId, type OwnLevel } from '@/lib/learn/own-level';
import { say, type Said } from '@/lib/learn/said';
import {
  MAX_OWN_LEVELS,
  OWN_LEVELS_KEY,
  ownLevelsText,
  placeLoaded,
  readOwnLevels,
  withOwnLevel,
  withoutOwnLevel,
  type Placed,
} from '@/lib/learn/own-store';
import { putBackAt } from '@/lib/put-back';
import { downloadTextFile } from './downloadFile';
import { checkLoadedProof } from './useLearn';

/**
 * The levels made on the Learn pages (ADR 0023), kept in this browser's local storage: the list,
 * keeping a level as it changes, and its file in and out (this computer, and the text GitHub
 * saves). Other tabs see a change through the storage event; this tab through its own listeners.
 * A loaded level's proof is run again before it is kept (D11).
 */

/**
 * A file opened: the level here it is, and what running its maker's solution here showed (to say
 * in the language shown, ADR 0029 step 2d).
 */
export type Imported =
  | (Extract<Placed, { ok: true }> & { readonly proof: Said | null })
  | Extract<Placed, { ok: false }>;

/** The level could not be kept in this browser. */
const NOT_KEPT: Said = { key: 'own.notKept' };

interface Snapshot {
  /** False until the page has read this browser's storage (and on the server). */
  readonly loaded: boolean;
  readonly levels: readonly OwnLevel[];
}

const SERVER: Snapshot = { loaded: false, levels: [] };
const listeners = new Set<() => void>();
let cache: { raw: string | null; snapshot: Snapshot } | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(OWN_LEVELS_KEY);
  } catch {
    return null;
  }
}

function getSnapshot(): Snapshot {
  const raw = readRaw();
  if (!cache || cache.raw !== raw) {
    cache = { raw, snapshot: { loaded: true, levels: readOwnLevels(raw) } };
  }
  return cache.snapshot;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === OWN_LEVELS_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The level deleted last, until the map's page is left: the map shows it with Undo beside it. */
let gone: { readonly level: OwnLevel; readonly index: number } | null = null;
const getGone = () => gone;
const noneGone = () => null;

function setGone(next: typeof gone): void {
  gone = next;
  for (const listener of listeners) listener();
}

/** Keeps the list; false when this browser would not keep it (storage full or turned off). */
function write(levels: readonly OwnLevel[]): boolean {
  try {
    window.localStorage.setItem(OWN_LEVELS_KEY, ownLevelsText(levels));
  } catch {
    return false;
  }
  for (const listener of listeners) listener();
  return true;
}

/** A new level's id, not taken here. */
function freeId(): string {
  const taken = getSnapshot().levels.map((level) => level.id);
  let id = newOwnId();
  while (taken.includes(id)) id = newOwnId();
  return id;
}

/** The levels made here (for a backup, ADR 0031 D5). */
export const storedOwnLevels = (): readonly OwnLevel[] => getSnapshot().levels;

/**
 * A level read from a file (or a backup, ADR 0031 D5, or a link, ADR 0042) kept here: its proof run again (D11), then
 * placed as D8 says.
 */
export async function importOwnLevel(level: OwnLevel): Promise<Imported> {
  const checked = await checkLoadedProof(level);
  // Read after the check: the list may have changed while it ran.
  const before = getSnapshot().levels;
  const placed = placeLoaded(before, checked.level, freeId);
  const changedHere =
    placed.ok &&
    (placed.levels.length !== before.length || placed.levels.some((each, k) => each !== before[k]));
  if (placed.ok && changedHere && !write(placed.levels)) {
    return { ok: false, message: say(NOT_KEPT), said: NOT_KEPT };
  }
  if (!placed.ok) return placed;
  // The same level here, solved by its maker here, keeps its own proof.
  const keptOwn = checked.dropped && placed.was === 'same' && isProved(placed.level);
  return {
    ...placed,
    proof: keptOwn ? { key: 'own.proof.keptOwn' } : checked.note,
  };
}

export interface OwnLevelsStore {
  readonly loaded: boolean;
  readonly levels: readonly OwnLevel[];
  readonly get: (id: string) => OwnLevel | null;
  /** Keeps a new or changed level; false when this browser would not keep it. */
  readonly save: (level: OwnLevel) => boolean;
  /** Deletes the level; `gone` is then what was deleted. */
  readonly remove: (id: string) => void;
  /** The level deleted last, to be put back. */
  readonly gone: OwnLevel | null;
  /** Puts it back where it was; false when this browser would not keep it. */
  readonly putBack: () => boolean;
  /** It is not to be shown any more. */
  readonly forgetGone: () => void;
  /** A new level's id, not taken here. */
  readonly newId: () => string;
  readonly full: boolean;
  /** Downloads the level's file; gives its name, or null where no file can be saved. */
  readonly exportFile: (level: OwnLevel) => string | null;
  readonly fileText: (level: OwnLevel) => string;
  /** Opens a file's text, its proof checked: the level here it is, or why not. */
  readonly importText: (text: string) => Promise<Imported>;
  /** Keeps a level from a link, checked as a file's is (ADR 0042), its proof run here. */
  readonly importLevel: (level: OwnLevel) => Promise<Imported>;
}

export function useOwnLevels(): OwnLevelsStore {
  const { loaded, levels } = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const get = useCallback(
    (id: string) => getSnapshot().levels.find((level) => level.id === id) ?? null,
    [],
  );
  const save = useCallback(
    (level: OwnLevel) => write(withOwnLevel(getSnapshot().levels, level)),
    [],
  );
  const remove = useCallback((id: string) => {
    const { levels: now } = getSnapshot();
    const index = now.findIndex((level) => level.id === id);
    if (index >= 0 && write(withoutOwnLevel(now, id))) setGone({ level: now[index]!, index });
  }, []);
  const removed = useSyncExternalStore(subscribe, getGone, noneGone);
  const putBack = useCallback(() => {
    if (!gone) return false;
    if (!write(putBackAt(getSnapshot().levels, gone.level, gone.index))) return false;
    setGone(null);
    return true;
  }, []);
  const forgetGone = useCallback(() => setGone(null), []);
  const newId = useCallback(() => freeId(), []);
  const fileText = useCallback(
    (level: OwnLevel) => levelFileText(level, new Date().toISOString()),
    [],
  );
  const exportFile = useCallback(
    (level: OwnLevel) => {
      const name = levelFileName(level.title);
      return downloadTextFile(name, fileText(level)) ? name : null;
    },
    [fileText],
  );
  const importText = useCallback(async (text: string): Promise<Imported> => {
    const read = parseLevelFile(text);
    if (!read.ok) return read;
    return importOwnLevel(read.level);
  }, []);
  return {
    loaded,
    levels,
    get,
    save,
    remove,
    gone: removed?.level ?? null,
    putBack,
    forgetGone,
    newId,
    full: levels.length >= MAX_OWN_LEVELS,
    exportFile,
    fileText,
    importText,
    importLevel: importOwnLevel,
  };
}
