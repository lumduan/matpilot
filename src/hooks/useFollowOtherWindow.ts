'use client';

import { useEffect, useRef } from 'react';

/** How long the other window must have been quiet: a drag there keeps the program many times. */
const QUIET_MS = 500;

/**
 * MatPilot open in two windows (ADR 0031, D15): `follow` is asked to show what the other one has
 * kept, when somebody comes back to this window, and, where both are in sight, once the other has
 * been quiet for a moment. While not `free` (a program runs, its Python is being edited) nothing
 * is changed under the person's hands; it is asked as soon as the page is free again.
 */
export function useFollowOtherWindow(follow: () => void, free: boolean): void {
  const latest = useRef(follow);
  useEffect(() => {
    latest.current = follow;
  }, [follow]);
  useEffect(() => {
    if (!free) return;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const now = () => {
      clearTimeout(quiet);
      if (document.visibilityState === 'visible') latest.current();
    };
    const soon = () => {
      clearTimeout(quiet);
      quiet = setTimeout(now, QUIET_MS);
    };
    now();
    window.addEventListener('storage', soon);
    window.addEventListener('focus', now);
    window.addEventListener('pageshow', now);
    document.addEventListener('visibilitychange', now);
    return () => {
      clearTimeout(quiet);
      window.removeEventListener('storage', soon);
      window.removeEventListener('focus', now);
      window.removeEventListener('pageshow', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, [free]);
}
