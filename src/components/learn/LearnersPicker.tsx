'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { useLearners } from '@/hooks/useLearners';
import { useWords } from '@/hooks/useLocale';
import { freeFace } from '@/lib/learn/faces';
import { MAX_LEARNERS, faceOf, type Learner } from '@/lib/learn/learners';
import { hasCourseStars, type Progress } from '@/lib/learn/progress';
import { LearnerDialog } from './LearnerDialog';
import { LearnerFace } from './LearnerFace';
import { TakeStarsDialog } from './TakeStars';

/** A learner's name as shown: theirs, or "Learner 2" until they have one. */
export function useLearnerLabel(): (learner: Learner, index: number) => string {
  const words = useWords();
  return (learner, index) => learner.name.trim() || words('learners.unnamed', { n: index + 1 });
}

/** How many learners the map shows at once: a class's others are behind "+12". */
const SHOWN = 8;

/**
 * Who is learning, on the Learn map (ADR 0031, D4): a button per learner on this computer, with
 * their drawn face and name, the one learning pressed, and + for another. The one learning opens a
 * menu of what is theirs alone: their face and name, their stars taken to another device by a code
 * and a link (./TakeStars.tsx) or as a file, and removing them
 * (asked first). Each learner has their own stars and the programs they left in the levels.
 */
export function LearnersPicker({
  progress,
  onSave,
  onLoad,
}: {
  /** The progress of the one learning. */
  readonly progress: Progress;
  /** Their progress as a file, and from one. */
  readonly onSave: () => void;
  readonly onLoad: () => void;
}) {
  const learners = useLearners();
  const words = useWords();
  const label = useLearnerLabel();
  /** The dialog open: a new learner, or the one learning's face and name, or their stars. */
  const [asking, setAsking] = useState<'add' | 'change' | 'take' | null>(null);
  const [menu, setMenu] = useState(false);
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = learners.current;
  const index = Math.max(
    0,
    learners.list.findIndex((each) => each.id === current.id),
  );
  const count = learners.list.length;
  const full = count >= MAX_LEARNERS;
  const only = count === 1;
  // The menu closes when a press lands outside it, as the top bar's menus do.
  useEffect(() => {
    if (!menu) return;
    const close = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menu]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !menu) return;
    setMenu(false);
    box.current?.querySelector<HTMLElement>('.learner-chip')?.focus();
  };
  const pick = (what: () => void) => () => {
    setMenu(false);
    what();
  };
  // The menu it was opened from is gone: the keyboard goes back to the learner's own button.
  const closed = () => {
    setAsking(null);
    requestAnimationFrame(() =>
      box.current?.querySelector<HTMLElement>('.learner-chip')?.focus({ preventScroll: true }),
    );
  };
  const remove = () => {
    if (only) return;
    if (!window.confirm(words('learners.removeConfirm', { name: label(current, index) }))) return;
    learners.remove(current.id);
  };
  // The one learning is always among those shown.
  const few = learners.list
    .map((learner, k) => ({ learner, k }))
    .filter(({ k }) =>
      all || count <= SHOWN ? true : k < (index < SHOWN ? SHOWN : SHOWN - 1) || k === index,
    );
  return (
    <div
      className="learners"
      role="group"
      aria-label={words('learners.title')}
      data-testid="learners"
    >
      {few.map(({ learner, k }) => {
        const here = learner.id === current.id;
        const chip = (
          <button
            type="button"
            className="learner-chip"
            aria-pressed={here}
            aria-expanded={here ? menu : undefined}
            title={here ? words('learners.menu', { name: label(learner, k) }) : undefined}
            onClick={() => {
              if (here) setMenu(!menu);
              else {
                setMenu(false);
                learners.switchTo(learner.id);
              }
            }}
            disabled={!learners.loaded}
            data-testid={`learner-${k}`}
            data-learner={learner.id}
          >
            <LearnerFace face={faceOf(learner)} />
            <span className="learner-name">{label(learner, k)}</span>
            {here && <Icon name="dots" />}
          </button>
        );
        return here ? (
          <div key={learner.id} className="learner-here" ref={box} onKeyDown={onKeyDown}>
            {chip}
            {menu && (
              <div className="learner-menu" data-testid="learner-menu">
                <button
                  type="button"
                  onClick={pick(() => setAsking('change'))}
                  data-testid="learners-change"
                >
                  <Icon name="smile" /> {words('learners.change')}
                </button>
                <button
                  type="button"
                  // Not `disabled`: a finger that presses it is told why (TakeStarsDialog).
                  aria-disabled={!hasCourseStars(progress)}
                  onClick={pick(() => setAsking('take'))}
                  data-testid="learners-take"
                >
                  <Icon name="devices" /> {words('stars.take')}
                </button>
                <button type="button" onClick={pick(onSave)} data-testid="learn-save-progress">
                  <Icon name="backup" /> {words('learn.save')}
                </button>
                <button type="button" onClick={pick(onLoad)} data-testid="learn-load-progress">
                  <Icon name="folder" /> {words('learn.load')}
                </button>
                <button
                  type="button"
                  onClick={pick(remove)}
                  disabled={only}
                  title={only ? words('learners.onlyOne') : undefined}
                  data-testid="learners-remove"
                >
                  <Icon name="bin" /> {words('learners.remove')}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div key={learner.id}>{chip}</div>
        );
      })}
      {few.length < count && (
        <button
          type="button"
          className="learner-chip learner-more"
          aria-label={words('learners.more', { n: count - few.length })}
          onClick={() => setAll(true)}
          data-testid="learners-more"
        >
          +{count - few.length}
        </button>
      )}
      <button
        type="button"
        className="learner-add"
        onClick={() => {
          setMenu(false);
          setAsking('add');
        }}
        disabled={!learners.loaded || full}
        title={full ? words('learners.full', { n: MAX_LEARNERS }) : words('learners.add')}
        aria-label={words('learners.add')}
        data-testid="learners-add"
      >
        <Icon name="plus" />
      </button>
      {asking === 'take' && (
        <TakeStarsDialog
          face={faceOf(current)}
          progress={progress}
          onSave={() => {
            closed();
            onSave();
          }}
          onClose={closed}
        />
      )}
      {(asking === 'add' || asking === 'change') && (
        <LearnerDialog
          title={words(asking === 'add' ? 'learners.new' : 'learners.change')}
          name={asking === 'add' ? '' : current.name}
          face={asking === 'add' ? freeFace(learners.list.map(faceOf)) : faceOf(current)}
          unnamed={words('learners.unnamed', { n: (asking === 'add' ? count : index) + 1 })}
          onDone={(name, face) => {
            if (asking === 'add') learners.add(name, face);
            else learners.change(current.id, name, face);
            closed();
          }}
          onClose={closed}
        />
      )}
    </div>
  );
}
