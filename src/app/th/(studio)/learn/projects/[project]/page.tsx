import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { projectPicture } from '@/app/share';
import { thaiPage } from '@/app/th/thai-page';
import { ProjectPage } from '@/components/learn/ProjectPage';
import { PROJECTS, projectById, projectHref } from '@/lib/learn/cards';
import { loadProjectTexts, shownProject } from '@/lib/learn/texts';
import { PROJECT_NAME } from '@/lib/project';

/** One Thai page per project, for the videos' Thai descriptions: never renamed once one has it. */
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
  const { title, about } = shownProject(project, await loadProjectTexts('th'));
  return thaiPage(
    projectHref(project),
    { title: `${title} – โปรเจกต์ – เรียน – ${PROJECT_NAME}`, description: about },
    { ...projectPicture(project), alt: `${title}: หุ่นยนต์บนสนามของโปรเจกต์นี้แบบ 3D` },
  );
}

export default async function ThaiLearnProjectPage({
  params,
}: {
  params: Promise<{ project: string }>;
}) {
  const { project } = await params;
  if (!projectById(project)) notFound();
  return <ProjectPage key={project} id={project} />;
}
