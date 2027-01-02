'use client';

import { use, type ReactNode } from 'react';
import { levelWords } from '@/hooks/useLevelTexts';

// One that cannot be loaded leaves the levels their English, as on the other addresses.
const spanishLevels = levelWords('es').catch(() => null);

/** A Learn page built in Spanish (../BuiltInSpanish.tsx): the levels' and the projects' own words too. */
export function BuiltInSpanishLevels({ children }: { children: ReactNode }) {
  use(spanishLevels);
  return children;
}
