'use client';

import { useSyncExternalStore } from 'react';
import { keepWatch, type KeptWork } from '@/lib/storage/keep';

const NOTHING: readonly KeptWork[] = [];

/**
 * What this browser would not keep on this page (ADR 0031, D2): the work the notice names, and
 * putting the notice away.
 */
export function useKeepNotice(): {
  readonly shown: readonly KeptWork[];
  readonly dismiss: () => void;
} {
  const shown = useSyncExternalStore(
    (listener) => keepWatch.subscribe(listener),
    () => keepWatch.shown,
    () => NOTHING,
  );
  return { shown, dismiss: () => keepWatch.dismiss() };
}
