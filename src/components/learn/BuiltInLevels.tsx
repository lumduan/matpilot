'use client';

import { use, type ReactNode } from 'react';
import { levelWords } from '@/hooks/useLevelTexts';

// One that cannot be loaded leaves the levels their English, as on the other addresses.
const thaiLevels = levelWords('th').catch(() => null);

/** A Learn page built in Thai (../BuiltIn.tsx): the levels' and the projects' own words too. */
export function BuiltInThaiLevels({ children }: { children: ReactNode }) {
  use(thaiLevels);
  return children;
}
