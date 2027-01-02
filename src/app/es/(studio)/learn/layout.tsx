import type { ReactNode } from 'react';
import { BuiltInSpanishLevels } from '@/components/learn/BuiltInSpanishLevels';

/** The Learn map and the projects built in Spanish, with the levels' own Spanish words. */
export default function SpanishLearnLayout({ children }: { children: ReactNode }) {
  return <BuiltInSpanishLevels>{children}</BuiltInSpanishLevels>;
}
