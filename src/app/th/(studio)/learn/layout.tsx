import type { ReactNode } from 'react';
import { BuiltInThaiLevels } from '@/components/learn/BuiltInLevels';

/** The Learn map and the projects built in Thai, with the levels' own Thai words. */
export default function ThaiLearnLayout({ children }: { children: ReactNode }) {
  return <BuiltInThaiLevels>{children}</BuiltInThaiLevels>;
}
