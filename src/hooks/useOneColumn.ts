'use client';

import { useSyncExternalStore } from 'react';
import { ONE_COLUMN } from '@/lib/learn/in-view';

/**
 * Whether the Learn pages are one column now (a phone, a tablet held upright): then a level's
 * parts, and the map's Start, come in another order on the page itself (LevelPlayer, LearnMap), so
 * the Tab key and a screen reader meet them in the order the eye does. CSS alone could move them
 * only for the eye. False on the server: the built page is the wide one until the browser says.
 */
export function useOneColumn(): boolean {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia?.(ONE_COLUMN);
      query?.addEventListener('change', change);
      return () => query?.removeEventListener('change', change);
    },
    () => window.matchMedia?.(ONE_COLUMN).matches ?? false,
    () => false,
  );
}
