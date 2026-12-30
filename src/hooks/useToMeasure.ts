'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { RobotMeasure } from '@/lib/robots/measures';
import {
  onlyFor,
  readToMeasure,
  setMeasured,
  startMeasuring,
  type ToMeasure,
} from '@/lib/robots/to-measure';
import { keepText } from '@/lib/storage/keep';
import { storedRobots } from './useRobots';

/** What is still to be measured on each robot (src/lib/robots/to-measure.ts), in this browser. */
const STORAGE_KEY = 'matpilot.robots.to-measure.v1';
const NONE: ToMeasure = {};

const listeners = new Set<() => void>();
/** What could not be stored (storage blocked), kept in this page's memory instead. */
let memory: string | null = null;
let cache: { raw: string | null; value: ToMeasure } | null = null;

function getSnapshot(): ToMeasure {
  let raw = memory;
  if (raw === null) {
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (cache?.raw !== raw) cache = { raw, value: readToMeasure(raw) };
  return cache.value;
}

function change(next: (marks: ToMeasure) => ToMeasure): void {
  const now = getSnapshot();
  const marks = next(now);
  if (marks === now) return;
  const raw = JSON.stringify(
    onlyFor(
      marks,
      storedRobots().map((robot) => robot.id),
    ),
  );
  memory = keepText(STORAGE_KEY, raw, 'robots') ? null : raw;
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** A robot was made on the page, and is kept already: everything on it is to be measured. */
export const startToMeasure = (id: string): void => change((marks) => startMeasuring(marks, id));

/** This robot's lengths still to measure, or null when it has no marks at all. */
export function useToMeasure(id: string): {
  readonly left: readonly RobotMeasure[] | null;
  readonly setDone: (measures: readonly RobotMeasure[], done?: boolean) => void;
} {
  const marks = useSyncExternalStore(subscribe, getSnapshot, () => NONE);
  const setDone = useCallback(
    (measures: readonly RobotMeasure[], done = true) =>
      change((now) => setMeasured(now, id, measures, done)),
    [id],
  );
  return { left: marks[id] ?? null, setDone };
}
