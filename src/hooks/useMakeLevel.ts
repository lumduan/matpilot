'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { makerHref, newOwnLevel } from '@/lib/learn/own-level';
import { useLocale } from './useLocale';
import { useOwnLevels } from './useOwnLevels';

/**
 * Makes a new level of one's own and opens it in the maker (ADR 0023), for the map's two buttons:
 * beside Start (src/components/learn/MakeLevelShortcut.tsx) and at Your levels (OwnLevels.tsx).
 */
export function useMakeLevel(): {
  /** False when this browser would not keep the new level: say so, `own.notKeptNew`. */
  readonly make: () => boolean;
  readonly ready: boolean;
  /** This browser holds as many levels as it may (`MAX_OWN_LEVELS`). */
  readonly full: boolean;
} {
  const router = useRouter();
  const { newId, save, loaded, full } = useOwnLevels();
  const { words } = useLocale();
  const make = useCallback(() => {
    const level = newOwnLevel(newId(), new Date().toISOString(), words('make.myLevel'));
    if (!save(level)) return false;
    router.push(makerHref(level.id));
    return true;
  }, [newId, save, router, words]);
  return { make, ready: loaded && !full, full };
}
