import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { spanishPage } from '@/app/es/spanish-page';
import { projectPicture } from '@/app/share';
import { ProjectPage } from '@/components/learn/ProjectPage';
import { PROJECTS, projectById, projectHref } from '@/lib/learn/cards';
import { loadProjectTexts, shownProject } from '@/lib/learn/texts';
import { PROJECT_NAME } from '@/lib/project';

/** One Spanish page per project: never renamed once a link to it is given out. */
export const dynamicParams = false;

export function generateStaticParams() {
  return PROJECTS.map((project) => ({ project: project.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ project: string }>;
}): Promise<Metadata> {
  const project = projectById((await params).project);
  if (!project) return { title: PROJECT_NAME };
  const { title, about } = shownProject(project, await loadProjectTexts('es'));
  return spanishPage(
    projectHref(project),
    { title: `${title} – Proyectos – Aprender – ${PROJECT_NAME}`, description: about },
    { ...projectPicture(project), alt: `${title}: el robot de este proyecto en su tapete, en 3D.` },
  );
}

export default async function SpanishLearnProjectPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (!projectById(project)) notFound();
  return <ProjectPage key={project} id={project} />;
}
