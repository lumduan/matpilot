'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useLearners } from '@/hooks/useLearners';
import { useWords } from '@/hooks/useLocale';
import { usePair } from '@/hooks/usePair';
import { faceOf, type Learner } from '@/lib/learn/learners';
import { playEffect } from '@/lib/sound/player';
import { LearnerFace } from './LearnerFace';
import { useLearnerLabel } from './LearnersPicker';
import { PressPicture, TellPicture } from './PairPictures';

/** The page is drawn and looked at before the two change over, so that they see it happen. */
const SEEN_MS = 700;

/**
 * Two children at one computer (ADR 0060), on a level's page: whose turn it is to press, and who
 * tells. The two faces change places when another level is opened after a pass, and at a press
 * here, any time: nobody is told that they must. With one learner here there is nothing.
 */
export function PairStrip({
  level,
  ready = true,
}: {
  readonly level: string;
  /** The page's blocks are there: before, a slow phone has no time to move anything. */
  readonly ready?: boolean;
}) {
  const { pair, changeOver, openLevel } = usePair();
  const { list } = useLearners();
  const words = useWords();
  const label = useLearnerLabel();
  const [changed, setChanged] = useState(false);
  const here = pair !== null;
  useEffect(() => {
    if (!here || !ready) return;
    const wait = setTimeout(() => {
      if (!openLevel(level)) return;
      playEffect('select');
      setChanged(true);
    }, SEEN_MS);
    return () => clearTimeout(wait);
  }, [here, ready, level, openLevel]);
  if (!pair) return null;
  const { learner, partner, presses, tells } = pair;
  const name = (each: Learner) => label(each, list.indexOf(each));
  const now = words('pair.now', { presses: name(presses), tells: name(tells) });
  return (
    <div className="pair">
      <button
        type="button"
        className="pair-strip"
        title={words('pair.change')}
        aria-label={`${now} ${words('pair.change')}`}
        onClick={() => {
          changeOver();
          playEffect('select');
          setChanged(true);
        }}
        data-testid="pair-strip"
        data-presses={presses.id}
      >
        <span className="pair-job pair-job-press">
          <PressPicture face={faceOf(presses)} />
          {words('pair.press')}
        </span>
        <Icon name="swap" />
        <span className="pair-job">
          <TellPicture />
          {words('pair.tell')}
        </span>
        {[learner, partner].map((each) => (
          <span
            key={each.id}
            className={`pair-face${each === presses ? '' : ' pair-face-tells'}`}
            data-testid={`pair-face-${each === learner ? 'learner' : 'partner'}`}
          >
            <LearnerFace face={faceOf(each)} />
          </span>
        ))}
      </button>
      {/* Said by a screen reader when they have changed over, not as the page opens. */}
      <span className="visually-hidden" role="status">
        {changed ? now : ''}
      </span>
    </div>
  );
}
