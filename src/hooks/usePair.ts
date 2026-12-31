'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { progressKey, type Learner } from '@/lib/learn/learners';
import {
  PAIR_KEY,
  PAIR_LASTS_MS,
  atLevel,
  changedOver,
  newPair,
  pairText,
  readPair,
  stillHere,
  tells,
  withSharedPass,
  type Pair,
  type SharedPass,
} from '@/lib/learn/pair';
import { NO_PROGRESS, mergeProgress, type Progress } from '@/lib/learn/progress';
import { keepText } from '@/lib/storage/keep';
import { progressChanged, storedProgress } from './storedProgress';
import { storedLearners, subscribeLearners, useLearners } from './useLearners';

/**
 * Two children at one computer (ADR 0060, src/lib/learn/pair.ts): who sits beside the one learning,
 * who presses now, and the friend's share of a level passed. In this tab's own storage; in this
 * page's memory where the browser has none.
 */

const listeners = new Set<() => void>();
let memory: string | null = null;
let read: { readonly raw: string; readonly pair: Pair | null } | null = null;
let ends: ReturnType<typeof setTimeout> | undefined;

function kept(): string | null {
  try {
    return window.sessionStorage.getItem(PAIR_KEY) ?? memory;
  } catch {
    return memory;
  }
}

function keep(pair: Pair | null): void {
  memory = pair && pairText(pair);
  try {
    if (memory === null) window.sessionStorage.removeItem(PAIR_KEY);
    else window.sessionStorage.setItem(PAIR_KEY, memory);
  } catch {
    // Kept in this page's memory.
  }
}

/** The two at this computer now, or null. Once they are not here any more, they are forgotten. */
export function pairNow(): Pair | null {
  const raw = kept();
  if (raw === null) return null;
  if (read?.raw !== raw) read = { raw, pair: readPair(raw) };
  if (read.pair && stillHere(read.pair, storedLearners(), Date.now())) return read.pair;
  keep(null);
  return null;
}

const tell = () => {
  for (const listener of [...listeners]) listener();
};

/** The two leave by themselves after an hour of nobody (the page then shows one learner again). */
function endInAnHour(): void {
  clearTimeout(ends);
  if (pairNow()) ends = setTimeout(tell, PAIR_LASTS_MS + 1000);
}

function write(pair: Pair | null): void {
  keep(pair);
  endInAnHour();
  tell();
}

/** A press or a key anywhere says that they are still here; written down once a minute. */
function used(): void {
  const pair = pairNow();
  const now = Date.now();
  if (pair && now - pair.used > 60_000) write({ ...pair, used: now });
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    document.addEventListener('pointerdown', used, { capture: true, passive: true });
    document.addEventListener('keydown', used, { capture: true, passive: true });
    endInAnHour();
  }
  listeners.add(listener);
  const leave = subscribeLearners(listener);
  return () => {
    leave();
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener('pointerdown', used, { capture: true });
    document.removeEventListener('keydown', used, { capture: true });
    clearTimeout(ends);
  };
}

/** What the browser would not keep of a friend's progress, until it does or the page is left. */
const unkept = new Map<string, Progress>();

/**
 * A level passed with a friend at the same computer: the friend's own progress gains it too, in this
 * browser. With hardly any room left, the stars go without the program. Nothing with one learner.
 */
export function passedTogether(pass: Omit<SharedPass, 'from'>, programs: readonly string[]): void {
  const pair = pairNow();
  if (!pair) return;
  const { partner } = pair;
  const theirs = mergeProgress(storedProgress(partner), unkept.get(partner) ?? NO_PROGRESS);
  const from = { progress: storedProgress(pair.learner), ids: programs };
  const whole = withSharedPass(theirs, { ...pass, from });
  const starsOnly = withSharedPass(theirs, { ...pass, from: { ...from, ids: [] } });
  if (
    [whole, starsOnly].some((each) =>
      keepText(progressKey(partner), JSON.stringify(each), 'friend'),
    )
  ) {
    unkept.delete(partner);
    progressChanged(partner);
  } else unkept.set(partner, whole);
  if (pair.passed !== pass.level) write({ ...pair, passed: pass.level, used: Date.now() });
}

export interface PairStore {
  /** The two, or null with one learner here. */
  readonly pair: {
    /** Whose page it is, and the friend beside them. */
    readonly learner: Learner;
    readonly partner: Learner;
    readonly presses: Learner;
    readonly tells: Learner;
  } | null;
  /** A friend, one of the learners here, sits beside the one learning. */
  readonly sitDown: (partner: string) => void;
  /** Just me. */
  readonly alone: () => void;
  readonly changeOver: () => void;
  /** A level is opened: whether that changed them over. */
  readonly openLevel: (level: string) => boolean;
}

export function usePair(): PairStore {
  const pair = useSyncExternalStore(subscribe, pairNow, () => null);
  const { list } = useLearners();
  const one = (id: string) => list.find((each) => each.id === id);
  const learner = pair && one(pair.learner);
  const partner = pair && one(pair.partner);
  const sitDown = useCallback((friend: string) => {
    write(newPair(storedLearners().current, friend, Date.now()));
  }, []);
  const alone = useCallback(() => write(null), []);
  const changeOver = useCallback(() => {
    const now = pairNow();
    if (now) write(changedOver(now));
  }, []);
  const openLevel = useCallback((level: string) => {
    const now = pairNow();
    const next = now && atLevel(now, level);
    if (next === now) return false;
    write(next);
    return true;
  }, []);
  return {
    pair:
      pair && learner && partner
        ? {
            learner,
            partner,
            presses: pair.hands === learner.id ? learner : partner,
            tells: tells(pair) === learner.id ? learner : partner,
          }
        : null,
    sitDown,
    alone,
    changeOver,
    openLevel,
  };
}
