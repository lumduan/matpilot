import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OwnLevelPage } from '@/components/learn/OwnLevelPage';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Your level – Learn – ${PROJECT_NAME}`,
  description: 'Play a Learn level made by you or a friend.',
};

/** A made level, played (ADR 0023); the level is named in the address and kept in the browser. */
export default function PlayLevelPage() {
  return (
    <Suspense fallback={null}>
      <OwnLevelPage />
    </Suspense>
  );
}
