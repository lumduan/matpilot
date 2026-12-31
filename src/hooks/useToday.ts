'use client';

import { useSyncExternalStore } from 'react';
import { dayNumber, FIRST_DAY, isoDay } from '@/lib/learn/today';

/** Reads the calendar again when the page is looked at again: a tablet may lie open for days. */
function subscribe(changed: () => void) {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
}

/** The date where the child is; the first day there is a level for, on a clock that is behind. */
function readToday(): string {
  const today = isoDay(new Date());
  return (dayNumber(today) ?? -1) < 0 ? FIRST_DAY : today;
}

/**
 * Today's date, for today's level (ADR 0055): "2026-12-31". `null` while the page starts: it was
 * built on another day.
 */
export const useToday = (): string | null => useSyncExternalStore(subscribe, readToday, () => null);
