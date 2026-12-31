'use client';

import { useLearners } from '@/hooks/useLearners';
import { useWords } from '@/hooks/useLocale';
import { usePair } from '@/hooks/usePair';
import { faceOf } from '@/lib/learn/learners';
import { LearnerFace } from './LearnerFace';
import { useLearnerLabel } from './LearnersPicker';

/**
 * Who is learning, small beside a level's number, when two or more learn on this computer (ADR
 * 0031): the stars and the program on the page are theirs, and a sister who opens the level in her
 * brother's place sees it before she changes his blocks (proposed 2026-12-26). Changing who is
 * learning stays on the Learn map. With one learner there is nothing to tell apart, and nothing
 * here; with two at this computer, ./PairStrip.tsx shows both.
 */
export function LearningNow() {
  const { loaded, list, current } = useLearners();
  const { pair } = usePair();
  const words = useWords();
  const label = useLearnerLabel();
  if (!loaded || list.length < 2 || pair) return null;
  const name = label(
    current,
    list.findIndex((each) => each.id === current.id),
  );
  const said = words('learners.now', { name });
  return (
    <p className="learn-who" title={said} data-testid="learn-who">
      <LearnerFace face={faceOf(current)} />
      <span className="visually-hidden">{said}</span>
      <span className="learn-who-name" aria-hidden="true">
        {name}
      </span>
    </p>
  );
}
