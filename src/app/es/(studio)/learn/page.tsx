import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import { LearnMap } from '@/components/learn/LearnMap';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/learn', {
  title: `Aprende a programar robots, nivel por nivel – ${PROJECT_NAME}`,
  description:
    'Aprende a programar un robot LEGO® SPIKE Prime nivel por nivel: retos cortos en un tapete que resuelves con bloques y ves en 3D, hasta una misión al estilo de WRO RoboMission.',
});

export default function SpanishLearnPage() {
  return <LearnMap />;
}
