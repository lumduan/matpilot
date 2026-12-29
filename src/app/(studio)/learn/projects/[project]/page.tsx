import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { inBoth, languagePair, projectPicture, shareCard } from '@/app/share';
import { ProjectPage } from '@/components/learn/ProjectPage';
import { PROJECTS, projectById, projectHref } from '@/lib/learn/cards';
import { loadProjectTexts } from '@/lib/learn/texts';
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
  if (!project) return { title: PROJECT_NAME };
  const thai = (await loadProjectTexts('th'))?.[project.id];
  return {
    title: `${project.title} – Projects – Learn – ${PROJECT_NAME}`,
    description: project.about,
    ...languagePair(projectHref(project)),
    ...shareCard(
      {
        title: inBoth(project.title, thai?.title),
        description: inBoth(project.about, thai?.about, ' '),
      },
      projectPicture(project),
    ),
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
