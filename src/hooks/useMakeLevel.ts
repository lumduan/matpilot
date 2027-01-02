'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { makerHref, newOwnLevel, untouchedLevel } from '@/lib/learn/own-level';
import { useLocale } from './useLocale';
import { useOwnLevels } from './useOwnLevels';

/**
 * Makes a new level of one's own and opens it in the maker (ADR 0023), for the map's two buttons:
 * beside Start (src/components/learn/LearnGo.tsx) and at Your levels (OwnLevels.tsx). One that was made
 * here and never changed is opened again: each press left another empty "My level" in the list.
 */
export function useMakeLevel(): {
  /** False when this browser would not keep the new level: say so, `own.notKeptNew`. */
  readonly make: () => boolean;
  readonly ready: boolean;
  /** This browser holds as many levels as it may (`MAX_OWN_LEVELS`). */
  readonly full: boolean;
} {
  const router = useRouter();
  const { levels, newId, save, loaded, full } = useOwnLevels();
  const { words } = useLocale();
  const make = useCallback(() => {
    const title = words('make.myLevel');
    const empty = levels.find((each) => untouchedLevel(each, title));
    const level = empty ?? newOwnLevel(newId(), new Date().toISOString(), title);
    if (!empty && !save(level)) return false;
    router.push(makerHref(level.id));
    return true;
  }, [levels, newId, save, router, words]);
  return { make, ready: loaded && !full, full };
}
