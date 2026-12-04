import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LevelMaker } from '@/components/learn/make/LevelMaker';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Make a level – Learn – ${PROJECT_NAME}`,
  description:
    'Make your own Learn level: a mat, a robot, goals and blocks. Try it, then share it as a file or on GitHub.',
};

/** The level maker (ADR 0023); the level is named in the address and kept in the browser. */
export default function MakeLevelPage() {
  return (
    <Suspense fallback={null}>
      <LevelMaker />
    </Suspense>
  );
}
