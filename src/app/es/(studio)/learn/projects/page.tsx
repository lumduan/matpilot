import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import { ProjectsPage } from '@/components/learn/ProjectPage';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/learn/projects', {
  title: `Proyectos de robots – Aprender – ${PROJECT_NAME}`,
  description:
    'Proyectos que acompañan los videos de MatPilot: una tecnología real, unos pocos niveles para programar una versión pequeña de ella en 3D y después un robot LEGO® SPIKE Prime.',
});

export default function SpanishLearnProjectsPage() {
  return <ProjectsPage />;
}
