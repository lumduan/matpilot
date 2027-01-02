'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  LEARNERS_KEY,
  currentLearner,
  learnersText,
  newLearnerId,
  onlyLearner,
  progressKey,
  readLearners,
  renamed,
  switched,
  withFace,
  withLearner,
  without,
  type Learner,
  type Learners,
} from '@/lib/learn/learners';
import type { Face } from '@/lib/learn/faces';
import { NAME_KEY } from '@/lib/learn/progress';
import { putBackAt } from '@/lib/put-back';
import { forgetText, keepText } from '@/lib/storage/keep';

/**
 * The learners on this computer (ADR 0031, D4), kept in this browser: who is learning, adding,
 * changing the name or the face of, switching and removing one. Other tabs see a change through the storage event, this
 * tab through its own listeners. When the browser will not keep them, they stay while the page
 * is open, and the page's notice says so (src/lib/storage/keep.ts).
 */

interface Snapshot {
  /** False until the page has read this browser's storage (and on the server). */
  readonly loaded: boolean;
  readonly learners: Learners;
}

const SERVER: Snapshot = { loaded: false, learners: onlyLearner('') };
const listeners = new Set<() => void>();
/** What the browser would not keep, kept in this page's memory instead. */
let memory: string | null = null;
let cache: { raw: string | null; name: string; snapshot: Snapshot } | null = null;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function getSnapshot(): Snapshot {
  const raw = memory ?? read(LEARNERS_KEY);
  // Before learners, the certificate's name was the only learner's.
  const name = raw === null ? (read(NAME_KEY) ?? '') : '';
  if (!cache || cache.raw !== raw || cache.name !== name) {
    cache = { raw, name, snapshot: { loaded: true, learners: readLearners(raw, name) } };
  }
  return cache.snapshot;
}

function write(next: Learners): void {
  const text = learnersText(next);
  memory = keepText(LEARNERS_KEY, text, 'progress') ? null : text;
  for (const listener of [...listeners]) listener();
}

/** Hears of every change to the learners, in this tab and in others. */
export function subscribeLearners(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LEARNERS_KEY || event.key === NAME_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The learners as this browser keeps them now (for a backup, outside React). */
export const storedLearners = (): Learners => getSnapshot().learners;

/** Keeps the learners (a restore, outside React). */
export const keepLearners = (learners: Learners): void => write(learners);

export interface LearnersStore {
  readonly loaded: boolean;
  readonly list: readonly Learner[];
  /** Whose progress the Learn pages show. */
  readonly current: Learner;
  /** Adds a learner and shows theirs; gives their id, or null when there are too many. */
  readonly add: (name: string, face: Face) => string | null;
  /** Adds a learner who sits beside the one learning (usePair.ts), whose page it stays. */
  readonly addBeside: (name: string, face: Face) => string | null;
  readonly rename: (id: string, name: string) => void;
  /** Another name and face for a learner, kept together. */
  readonly change: (id: string, name: string, face: Face) => void;
  readonly switchTo: (id: string) => void;
  /** Removes a learner and their progress from this browser (the page asks first). */
  /** Gives what puts them back, or null where nobody was removed. */
  readonly remove: (id: string) => (() => void) | null;
}

/** A new learner, shown or not; their id, or null when there are too many. */
function addLearner(name: string, face: Face, show: boolean): string | null {
  const now = getSnapshot().learners;
  const id = newLearnerId(now.list.map((each) => each.id));
  const next = withLearner(now, name, id, face);
  if (next === now) return null;
  write(show ? next : switched(next, now.current));
  return id;
}

export function useLearners(): LearnersStore {
  const { loaded, learners } = useSyncExternalStore(subscribeLearners, getSnapshot, () => SERVER);
  const add = useCallback((name: string, face: Face) => addLearner(name, face, true), []);
  const addBeside = useCallback((name: string, face: Face) => addLearner(name, face, false), []);
  const rename = useCallback((id: string, name: string) => {
    write(renamed(getSnapshot().learners, id, name));
  }, []);
  const change = useCallback((id: string, name: string, face: Face) => {
    write(withFace(renamed(getSnapshot().learners, id, name), id, face));
  }, []);
  const switchTo = useCallback((id: string) => {
    const now = getSnapshot().learners;
    if (now.current !== id) write(switched(now, id));
  }, []);
  const remove = useCallback((id: string) => {
    const now = getSnapshot().learners;
    const index = now.list.findIndex((each) => each.id === id);
    const next = without(now, id);
    if (next === null || index < 0) return null;
    const progress = read(progressKey(id));
    write(next);
    forgetText(progressKey(id));
    return () => {
      // Their progress first: it is read as soon as they are there again.
      if (progress !== null) keepText(progressKey(id), progress, 'progress');
      write({
        list: [...putBackAt(getSnapshot().learners.list, now.list[index]!, index)],
        current: id,
      });
    };
  }, []);
  return {
    loaded,
    list: learners.list,
    current: currentLearner(learners),
    add,
    addBeside,
    rename,
    change,
    switchTo,
    remove,
  };
}
