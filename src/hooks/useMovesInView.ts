'use client';

import { useCallback, useState } from 'react';

/** How long a picture moves when it comes into the window: long enough to be seen, then still. */
const MOVES_MS = 4_800;

/**
 * Whether a picture should be moving by itself. With a mouse it never does: pointing at it is what
 * moves it (globals.css). A touch screen has nothing to point with, so there it moves for a moment
 * each time most of it comes into the window, then rests. Give the first to the element as its
 * `ref`. A device that asks for less motion gets none: the CSS leaves the movements out.
 */
export function useMovesInView(): [(element: Element | null) => (() => void) | undefined, boolean] {
  const [moving, setMoving] = useState(false);
  const ref = useCallback((element: Element | null) => {
    if (!element || !window.matchMedia('(hover: none)').matches) return undefined;
    let timer = 0;
    const watcher = new IntersectionObserver(
      ([change]) => {
        window.clearTimeout(timer);
        setMoving(!!change?.isIntersecting);
        if (change?.isIntersecting) timer = window.setTimeout(() => setMoving(false), MOVES_MS);
      },
      { threshold: 0.6 },
    );
    watcher.observe(element);
    return () => {
      window.clearTimeout(timer);
      watcher.disconnect();
    };
  }, []);
  return [ref, moving];
}
