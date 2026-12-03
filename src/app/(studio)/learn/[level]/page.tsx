import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LevelPage } from '@/components/learn/LevelPage';
import { LEVELS, levelById, levelNumber } from '@/lib/learn/course';
import { PROJECT_NAME } from '@/lib/project';

/** One page per level, made when the site is built (the site is a static export). */
export const dynamicParams = false;

export function generateStaticParams() {
  return LEVELS.map((level) => ({ level: level.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string }>;
}): Promise<Metadata> {
  const level = levelById((await params).level);
  return {
    title: level ? `${levelNumber(level)} ${level.title} – Learn – ${PROJECT_NAME}` : PROJECT_NAME,
    description: level?.goal,
  };
}

export default async function LearnLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  if (!levelById(level)) notFound();
  // A new page for each level, so nothing of the last one stays.
  return <LevelPage key={level} id={level} />;
}
