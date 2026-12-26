'use client';

import { useEffect, useRef } from 'react';

/**
 * Brings the block a run stopped at into view, once for each run (src/lib/blocks/why-stopped.ts).
 * `run` is the run it stopped in, or `null` while there is nothing to show. The words about it take
 * room from the blocks, most of all on a phone: so the block is shown a frame after the blocks have
 * been given their new size, or it would be put in the middle of room that is no longer there.
 */
export function useShowStopped(run: object | number | null, show: () => void): void {
  const latest = useRef(show);
  useEffect(() => {
    latest.current = show;
  });
  const shown = useRef<object | number | null>(null);
  useEffect(() => {
    if (run === null || shown.current === run) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        shown.current = run;
        latest.current();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [run]);
}
