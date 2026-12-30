'use client';

import { useSyncExternalStore } from 'react';

/** Where the Mats page's panel goes under the mat: the same width as in globals.css, `.mats-body`. */
const PANEL_BELOW = '(max-width: 48rem)';

/**
 * Whether the Mats page has its panel under the mat now (a phone), not beside it. Then the mat and
 * the panel are not seen together, and the moves of a path are over the mat too (PathBar). False on
 * the server: the built page is the wide one until the browser says.
 */
export function usePanelBelow(): boolean {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia?.(PANEL_BELOW);
      query?.addEventListener('change', change);
      return () => query?.removeEventListener('change', change);
    },
    () => window.matchMedia?.(PANEL_BELOW).matches ?? false,
    () => false,
  );
}
