import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProjectPage } from '@/components/learn/ProjectPage';
import { PROJECTS, projectById } from '@/lib/learn/projects';
import { PROJECT_NAME } from '@/lib/project';

/**
 * One page per project (ADR 0033 D2), made when the site is built, at an address a video's
 * description carries: never renamed once it does.
 */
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
  return {
    title: project ? `${project.title} – Projects – Learn – ${PROJECT_NAME}` : PROJECT_NAME,
    description: project?.about,
  };
}

export default async function LearnProjectPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (!projectById(project)) notFound();
  return <ProjectPage key={project} id={project} />;
}
