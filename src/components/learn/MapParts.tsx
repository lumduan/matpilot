'use client';

import Link from 'next/link';
import { useWords } from '@/hooks/useLocale';
import type { Level } from '@/lib/learn/level';
import { placeNumber } from '@/lib/learn/projects';
import { levelProgress, type Progress } from '@/lib/learn/progress';
import { shownLevel, type LevelTexts } from '@/lib/learn/texts';
import { LevelThumb } from './LevelThumb';
import { Stars } from './Stars';

/**
 * A level on the map (ADR 0022), a unit's or a project's (ADR 0033): its picture, number, title
 * and stars, and whether it is passed or the one to do next. Its test id, `learn-bubble-<id>`, is
 * what scripts/docs-pictures/docs_pictures.py takes the levels' pictures by.
 */
export function LevelBubble({
  level,
  progress,
  current,
  levelTexts,
}: {
  level: Level;
  progress: Progress;
  /** The level Start or Carry on goes to. */
  current: boolean;
  levelTexts: LevelTexts | null;
}) {
  const mine = levelProgress(progress, level.id);
  const state = mine.passed ? 'passed' : current ? 'current' : 'to-do';
  return (
    <li>
      <Link
        href={`/learn/${level.id}`}
        className={`learn-bubble learn-bubble-${state}`}
        data-testid={`learn-bubble-${level.id}`}
        data-state={state}
        aria-current={state === 'current' ? 'step' : undefined}
      >
        <span className="learn-thumb">
          <LevelThumb level={level} />
        </span>
        <span className="learn-bubble-title">
          <span className="learn-bubble-number">{placeNumber(level)}</span>{' '}
          {shownLevel(level, levelTexts).title}
        </span>
        {mine.passed && <Stars count={mine.stars} label="best" />}
      </Link>
    </li>
  );
}

/** How many of a unit's or a project's levels are passed: "3 of 7", and a tick when all are. */
export function UnitProgress({ done, of }: { done: number; of: number }) {
  const words = useWords();
  return (
    <span
      className="learn-unit-progress"
      data-done={done === of}
      role="img"
      aria-label={words('learn.unitProgressLabel', { done, of })}
    >
      {done === of ? '✓ ' : ''}
      {words('learn.unitProgress', { done, of })}
    </span>
  );
}
