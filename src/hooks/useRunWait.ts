'use client';

import { useCallback, useRef, useState } from 'react';

/**
 * How long Run stays off after Stop, or after a run on a mat has been worked out: the second press
 * of a double click on Run or on Stop, or a press meant for Stop that comes just too late, runs
 * nothing (a Learn level, review item U8 of 2026-12-14; the Mats page, 2026-12-23).
 */
export const RUN_AGAIN_AFTER_MS = 800;

/** `settle()` begins the wait, or begins it again; `settling` is true until it is over. */
export function useRunWait() {
  const [settling, setSettling] = useState(false);
  const timer = useRef(0);
  const settle = useCallback(() => {
    setSettling(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSettling(false), RUN_AGAIN_AFTER_MS);
  }, []);
  return { settling, settle };
}
