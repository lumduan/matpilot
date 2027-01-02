'use client';

import { useEffect, useRef, useState } from 'react';
import {
  EMPTY_DRAFT,
  PATHS_KEY,
  newItemId,
  pathsData,
  pathsFor,
  readPaths,
  selectItem,
  type PathDraft,
} from '@/lib/mats/path-edit';
import type { PathItem } from '@/lib/mats/path';
import { keepText } from '@/lib/storage/keep';
import { KeptText } from '@/lib/storage/kept-text';
import { useFollowOtherWindow } from './useFollowOtherWindow';

/** How many changes Undo can take back. */
const UNDO_LIMIT = 50;

/** Every mat's moves kept in this browser (also read by a backup, ADR 0031 D5). */
export function storedPaths(): Record<string, readonly PathItem[]> {
  try {
    return readPaths(window.localStorage.getItem(PATHS_KEY));
  } catch {
    return {};
  }
}

const stored = storedPaths;

/**
 * Keeps a mat's moves. When the browser will not, they stay while the page is open, and the
 * page's notice says so (src/lib/storage/keep.ts, ADR 0031).
 */
export function keepMatPath(matId: string, items: readonly PathItem[]): void {
  keepText(PATHS_KEY, pathsData({ ...stored(), [matId]: items }), 'paths');
}

/** A deleted mat's moves go too; gives what puts them back. */
export function forgetMatPath(matId: string): () => void {
  try {
    const paths = stored();
    const items = paths[matId];
    if (!items) return () => undefined;
    delete paths[matId];
    window.localStorage.setItem(PATHS_KEY, pathsData(paths));
    return () => keepMatPath(matId, items);
  } catch {
    // Storage is blocked: nothing was kept.
    return () => undefined;
  }
}

/** One mat's moves as they are read back, to compare: a move made on the page may order its keys otherwise. */
const readBack = (matId: string, items: PathDraft['items']): string =>
  JSON.stringify(
    pathsFor(readPaths(pathsData({ [matId]: items.map((each) => each.item) })), matId),
  );

const listed = (items: readonly PathItem[]): PathDraft => ({
  items: items.map((item) => ({ id: newItemId(), item })),
  selected: null,
});

export interface MatPath {
  readonly draft: PathDraft;
  readonly items: readonly PathItem[];
  readonly canUndo: boolean;
  /** A change Undo can take back. */
  readonly change: (next: (draft: PathDraft) => PathDraft) => void;
  /**
   * A change while a point is dragged: Undo takes the whole drag back at once. `done` ends the
   * drag.
   */
  readonly drag: (next: (draft: PathDraft) => PathDraft, done: boolean) => void;
  readonly select: (id: string | null) => void;
  readonly undo: () => void;
}

/**
 * The Path tab's moves for the open mat (src/lib/mats/path-edit.ts), kept in this browser for
 * each mat, with Undo.
 */
export function useMatPath(matId: string | null): MatPath {
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [draft, setDraft] = useState<PathDraft>(EMPTY_DRAFT);
  const [history, setHistory] = useState<readonly PathDraft[]>([]);
  const dragging = useRef(false);
  // Another mat: its own moves, and nothing to undo.
  if (matId !== loadedFor) {
    setLoadedFor(matId);
    setDraft(
      matId && typeof window !== 'undefined' ? listed(pathsFor(stored(), matId)) : EMPTY_DRAFT,
    );
    setHistory([]);
  }

  // The moves as this window read or changed them last (ADR 0031, D15).
  const [kept] = useState(() => new KeptText(PATHS_KEY, 'paths'));
  useEffect(() => {
    kept.read();
  }, [kept, matId]);
  const keep = (items: PathDraft['items']) => {
    if (matId) {
      kept.keep(pathsData({ ...stored(), [matId]: items.map((each) => each.item) }));
    }
  };
  // MatPilot open in a second window: coming back to this one, the mat's moves are as they were left
  // there, and Undo brings this window's back.
  useFollowOtherWindow(() => {
    if (dragging.current || !matId || kept.news() === null) return;
    kept.read();
    const newest = pathsFor(stored(), matId);
    if (JSON.stringify(newest) === readBack(matId, draft.items)) return;
    setHistory([...history, draft].slice(-UNDO_LIMIT));
    setDraft(listed(newest));
  }, matId !== null);

  // From event handlers only, so `draft` and `history` are the ones on the screen. True when the
  // moves changed.
  const apply = (next: (draft: PathDraft) => PathDraft, remember: boolean): boolean => {
    const changed = next(draft);
    if (changed === draft) return false;
    setDraft(changed);
    if (changed.items === draft.items) return false;
    if (remember) setHistory([...history, draft].slice(-UNDO_LIMIT));
    keep(changed.items);
    return true;
  };
  const change = (next: (draft: PathDraft) => PathDraft) => {
    apply(next, true);
  };
  // Undo's step is taken at the drag's first real change (its first moves may change nothing).
  const drag = (next: (draft: PathDraft) => PathDraft, done: boolean) => {
    if (apply(next, !dragging.current)) dragging.current = true;
    if (done) dragging.current = false;
  };
  const select = (id: string | null) => setDraft(selectItem(draft, id));
  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setDraft(previous);
    setHistory(history.slice(0, -1));
    keep(previous.items);
  };

  return {
    draft,
    items: draft.items.map((each) => each.item),
    canUndo: history.length > 0,
    change,
    drag,
    select,
    undo,
  };
}
