import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LevelPage } from '@/components/learn/LevelPage';
import { placeNumber } from '@/lib/learn/cards';
import { forItsPage } from '@/lib/learn/level';
import { ALL_LEVELS, findLevel } from '@/lib/learn/projects';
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
  return {
    title: level ? `${placeNumber(level)} ${level.title} – Learn – ${PROJECT_NAME}` : PROJECT_NAME,
    description: level?.goal,
  };
}

export default async function LearnLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const level = findLevel((await params).level);
  if (!level) notFound();
  // A new page for each level, so nothing of the last one stays.
  return <LevelPage key={level.id} level={forItsPage(level)} />;
}
