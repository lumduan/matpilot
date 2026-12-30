import type { Metadata } from 'next';
import { languagePair } from '@/app/share';
import { LearnMap } from '@/components/learn/LearnMap';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/learn'),
  title: `Learn – ${PROJECT_NAME}`,
  description:
    'Learn to program a LEGO® SPIKE Prime robot one level at a time: small problems on a mat, solved with blocks and watched in 3D, up to a WRO RoboMission style mission.',
};

export default function LearnPage() {
  return <LearnMap />;
}
