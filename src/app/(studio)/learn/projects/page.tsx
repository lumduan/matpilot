import type { Metadata } from 'next';
import { languagePair } from '@/app/share';
import { ProjectsPage } from '@/components/learn/ProjectPage';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  ...languagePair('/learn/projects'),
  title: `Projects – Learn – ${PROJECT_NAME}`,
  description:
    'Projects that go with MatPilot’s videos: a real technology, a few levels to program a small version of it in 3D, then a LEGO® SPIKE Prime robot.',
};

/** Every project (ADR 0033 D2), for the video channel's own links. */
export default function LearnProjectsPage() {
  return <ProjectsPage />;
}
