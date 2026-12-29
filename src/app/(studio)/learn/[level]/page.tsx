import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { inBoth, projectPicture, shareCard } from '@/app/share';
import { LevelPage } from '@/components/learn/LevelPage';
import { placeNumber, placeOf } from '@/lib/learn/cards';
import { forItsPage } from '@/lib/learn/level';
import { ALL_LEVELS, findLevel } from '@/lib/learn/projects';
import { loadLevelTexts } from '@/lib/learn/texts';
import { PROJECT_NAME } from '@/lib/project';

/**
 * One page per level, the course's and the projects' (ADR 0033 D2), made when the site is built
 * (the site is a static export).
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_LEVELS.map((level) => ({ level: level.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string }>;
}): Promise<Metadata> {
  const level = findLevel((await params).level);
  if (!level) return { title: PROJECT_NAME };
  const thai = (await loadLevelTexts('th'))?.[level.id];
  const place = placeOf(level);
  const number = placeNumber(level);
  return {
    title: `${number} ${level.title} – Learn – ${PROJECT_NAME}`,
    description: level.goal,
    ...shareCard(
      {
        title: `${number} ${inBoth(level.title, thai?.title)}`,
        description: inBoth(level.goal, thai?.goal, ' '),
      },
      place?.kind === 'project' ? projectPicture(place.project) : undefined,
    ),
  };
}

export default async function LearnLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const level = findLevel((await params).level);
  if (!level) notFound();
  // A new page for each level, so nothing of the last one stays.
  return <LevelPage key={level.id} level={forItsPage(level)} />;
}
