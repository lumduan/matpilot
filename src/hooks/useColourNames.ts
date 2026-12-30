'use client';

import { useSyncExternalStore } from 'react';
import { colourNames, setColourNames, subscribeColourNames } from '@/lib/theme/colour-names';

/**
 * Whether the colours' names are shown (src/lib/theme/colour-names.ts, ADR 0052), and the switch,
 * the same in every tab. The built page and hydration have them off.
 */
export function useColourNames(): readonly [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribeColourNames, colourNames, () => false);
  return [on, setColourNames] as const;
}
