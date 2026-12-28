'use client';

import { useEffect, useRef, useState } from 'react';
import { readTry, TRY_KEY, TRY_MAX_AGE_MS, tryData, type TryNote } from '@/lib/sim/try-on-screen';

/** Leaves the note for the Mats page (src/lib/sim/try-on-screen.ts), where the browser lets it. */
export function leaveTryNote(robotId: string | null): void {
  try {
    window.sessionStorage.setItem(TRY_KEY, tryData(robotId, Date.now()));
  } catch {
    // The Mats page then opens as it always does.
  }
}

function takeTryNote(): TryNote | null {
  try {
    const raw = window.sessionStorage.getItem(TRY_KEY);
    if (raw !== null) window.sessionStorage.removeItem(TRY_KEY);
    return readTry(raw, Date.now());
  } catch {
    return null;
  }
}

/**
 * On the Mats page: the blocks run on the screen by themselves when the Blocks page asked for it.
 * `step` is called after each render until it says it is done: it does the next thing the page
 * lacks (a mat, the robot on it) and starts the run when nothing is missing. After a minute it is
 * not called any more: a run that begins by itself long after the press is nobody's. True once it
 * was asked for, for as long as the page is open: the page then offers the way back to the blocks.
 */
export function useTryOnScreen(step: (note: TryNote) => 'wait' | 'done'): boolean {
  const note = useRef<TryNote | null>(null);
  const looked = useRef(false);
  const until = useRef(0);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!looked.current) {
      looked.current = true;
      note.current = takeTryNote();
      until.current = Date.now() + TRY_MAX_AGE_MS;
      if (note.current) queueMicrotask(() => setAsked(true));
    }
    const now = note.current;
    if (now && (Date.now() > until.current || step(now) === 'done')) note.current = null;
  });
  return asked;
}
