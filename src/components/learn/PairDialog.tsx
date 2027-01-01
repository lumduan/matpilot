'use client';

import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { useWords } from '@/hooks/useLocale';
import { MAX_LEARNERS, faceOf, type Learner } from '@/lib/learn/learners';
import { LearnerFace } from './LearnerFace';

/**
 * Two of us (ADR 0060): who sits beside the one learning, one press on a face, or somebody new.
 */
export function PairDialog({
  others,
  onPick,
  onNew,
  onClose,
}: {
  /** The other learners here, as the map names them. */
  readonly others: readonly { readonly learner: Learner; readonly name: string }[];
  readonly onPick: (learner: string) => void;
  readonly onNew: () => void;
  readonly onClose: () => void;
}) {
  const words = useWords();
  const full = others.length + 1 >= MAX_LEARNERS;
  return (
    <Dialog title={words('pair.who')} onClose={onClose} testId="pair-dialog">
      <div className="stars-choices pair-choices">
        {others.map(({ learner, name }, k) => (
          <button
            key={learner.id}
            type="button"
            className="learner-chip"
            data-autofocus={k === 0 || undefined}
            onClick={() => onPick(learner.id)}
            data-testid={`pair-with-${learner.id}`}
          >
            <LearnerFace face={faceOf(learner)} />
            <span className="learner-name">{name}</span>
          </button>
        ))}
        <button
          type="button"
          className="learner-chip stars-new"
          onClick={onNew}
          disabled={full}
          title={full ? words('learners.full', { n: MAX_LEARNERS }) : undefined}
          data-testid="pair-new"
        >
          <span className="stars-new-mark">
            <Icon name="plus" />
          </span>
          {words('learners.new')}
        </button>
      </div>
    </Dialog>
  );
}
