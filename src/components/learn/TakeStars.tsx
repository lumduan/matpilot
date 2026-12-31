'use client';

import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { LinkDialog } from '@/components/LinkDialog';
import { useWords } from '@/hooks/useLocale';
import { useStarsLink } from '@/hooks/useTakeStars';
import type { Face } from '@/lib/learn/faces';
import type { Progress } from '@/lib/learn/progress';
import { starsToTake } from '@/lib/share/stars-link';
import { LearnerFace } from './LearnerFace';

/** What goes along, or came, in pictures: the face, the levels passed and the stars. */
export function StarsHeld({
  face,
  levels,
}: {
  readonly face: Face | null;
  /** The stars of each level passed. */
  readonly levels: readonly number[];
}) {
  const words = useWords();
  const stars = levels.reduce((sum, each) => sum + each, 0);
  return (
    // The Dialog puts the focus here: the first thing to hear, and no button is chosen by itself.
    <p className="stars-held" tabIndex={-1} data-autofocus data-testid="stars-held">
      {face && (
        <span className="stars-held-face">
          <LearnerFace face={face} />
        </span>
      )}
      <span className="visually-hidden">
        {words('stars.holds', { levels: levels.length, stars })}
      </span>
      <span className="stars-held-count stars-held-levels" aria-hidden="true">
        <Icon name="flag" /> {levels.length}
      </span>
      <span className="stars-held-count stars-held-stars" aria-hidden="true">
        <Icon name="star" /> {stars}
      </span>
    </p>
  );
}

/**
 * Take my stars to another device (ADR 0031, amendment of 2026-12-31): a code for the other
 * device's camera, and the same as a link. The face and the stars go; the programs stay, which it
 * says. Before the first pass there is nothing to take, and it says that.
 */
export function TakeStarsDialog({
  face,
  progress,
  onSave,
  onClose,
}: {
  readonly face: Face;
  readonly progress: Progress;
  readonly onSave: () => void;
  readonly onClose: () => void;
}) {
  const words = useWords();
  const share = useStarsLink(face, progress);
  const levels = [...starsToTake(progress).values()];
  if (levels.length === 0) {
    return (
      <Dialog title={words('stars.take')} onClose={onClose} testId="share-dialog">
        <p data-testid="stars-none">{words('stars.none')}</p>
      </Dialog>
    );
  }
  return (
    <LinkDialog
      title={words('stars.take')}
      name={words('stars.mine')}
      share={share}
      // Never shown: all the stars there are fit in a code (stars-link.test.ts).
      tooBigQr="share.tooBigQr"
      sendWord="stars.send"
      lead={
        <>
          <StarsHeld face={face} levels={levels} />
          <p className="stars-point">{words('stars.point')}</p>
        </>
      }
      onClose={onClose}
      onSave={onSave}
    >
      <p>{words('stars.goes')}</p>
      <p>{words('stars.anybody')}</p>
    </LinkDialog>
  );
}
