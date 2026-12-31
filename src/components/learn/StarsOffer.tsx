'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { CopyAddress } from '@/components/InAppNotice';
import { useCopyBox } from '@/hooks/useAskAi';
import { useInApp, useWayOut } from '@/hooks/useInApp';
import { useLearners } from '@/hooks/useLearners';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { useSharedStars } from '@/hooks/useTakeStars';
import type { InApp } from '@/lib/compat/in-app';
import { findCard } from '@/lib/learn/cards';
import { MAX_LEARNERS, faceOf, type Learner } from '@/lib/learn/learners';
import type { Choice, StarsTaken, WhoseStars } from '@/lib/learn/stars-here';
import type { TakenStars } from '@/lib/share/stars-link';
import { LearnerFace } from './LearnerFace';
import { useLearnerLabel } from './LearnersPicker';
import { StarsHeld } from './TakeStars';

/**
 * Stars that came with the page's address, from another device (ADR 0031, amendment of
 * 2026-12-31): whose face it is, how many levels and stars, and one question before anything is
 * kept: which learner here they are, or a new one. Nothing here is ever replaced or taken away.
 */
export function StarsOffer() {
  const words = useWords();
  const sayIt = useSaid();
  const { came, refused, keep, putAway } = useSharedStars();
  const [taken, setTaken] = useState<StarsTaken | null>(null);
  const [notKept, setNotKept] = useState(false);
  const close = () => {
    setTaken(null);
    setNotKept(false);
    putAway();
  };
  if (!came && !refused && !taken) return null;
  return (
    <Dialog title={words('stars.title')} onClose={close} testId="stars-offer">
      {came ? (
        <Offer
          stars={came.stars}
          whose={came.whose}
          onKeep={(learner) => {
            const kept = keep(learner);
            setNotKept(kept === null);
            // Nothing new: the map, with that learner's stars, says enough.
            setTaken(kept && kept.gained > 0 ? kept : null);
          }}
          onClose={close}
        />
      ) : taken ? (
        <Kept taken={taken} onClose={close} />
      ) : (
        <div className="stars-offer">
          <p className="notice notice-warn" role="alert" data-testid="stars-refused">
            {sayIt(refused!)}
          </p>
          <button type="button" className="button button-primary stars-button" onClick={close}>
            {words('learners.ok')}
          </button>
        </div>
      )}
      {came && notKept && (
        <p className="notice notice-error" role="alert" data-testid="stars-not-kept">
          {words('stars.notKept')}
        </p>
      )}
    </Dialog>
  );
}

function Offer({
  stars,
  whose,
  onKeep,
  onClose,
}: {
  readonly stars: TakenStars;
  readonly whose: WhoseStars;
  readonly onKeep: (learner: string | null) => void;
  readonly onClose: () => void;
}) {
  const words = useWords();
  const name = useName();
  const inApp = useInApp();
  /** They are not the learner here who has them all: then the question is asked after all. */
  const [another, setAnother] = useState(false);
  const known = [...stars.levels].filter(([id]) => findCard(id) !== null);
  const unknown = stars.levels.size - known.length;
  const notNow = (
    <button
      type="button"
      className="button stars-button"
      onClick={onClose}
      data-testid="stars-not-now"
    >
      {words('share.level.notNow')}
    </button>
  );
  return (
    <div className="stars-offer" data-kind={another ? 'ask' : whose.kind}>
      <StarsHeld face={stars.face} levels={known.map(([, count]) => count)} />
      {unknown > 0 && (
        <p className="field-hint" data-testid="stars-unknown">
          {words('stars.unknown', { n: unknown })}
        </p>
      )}
      {whose.kind === 'fresh' ? (
        <>
          {inApp && <OutFirst inApp={inApp} />}
          <div className="stars-answers">
            <button
              type="button"
              className={`button ${inApp ? '' : 'button-primary '}stars-button`}
              onClick={() => onKeep(whose.learner.id)}
              data-testid="stars-keep"
            >
              <Icon name="star" /> {words('stars.keep')}
            </button>
            {notNow}
          </div>
        </>
      ) : whose.kind === 'here' && !another ? (
        <>
          <p className="stars-here" data-testid="stars-here">
            <Icon name="check" /> {words('stars.here', { name: name(whose.learner) })}
          </p>
          <div className="stars-answers">
            <button
              type="button"
              className="button button-primary stars-button"
              onClick={() => onKeep(whose.learner.id)}
              data-testid="stars-ok"
            >
              {words('learners.ok')}
            </button>
            <button
              type="button"
              className="button stars-button"
              onClick={() => setAnother(true)}
              data-testid="stars-another"
            >
              {words('stars.someoneElse')}
            </button>
          </div>
        </>
      ) : (
        <>
          {inApp && <OutFirst inApp={inApp} />}
          <Whose choices={whose.choices} onKeep={onKeep} />
          <div className="stars-answers">{notNow}</div>
        </>
      )}
      {!inApp && !(whose.kind === 'here' && !another) && <OtherBrowser />}
    </div>
  );
}

/** A learner's name as the map shows it. */
function useName(): (learner: Learner) => string {
  const { list } = useLearners();
  const label = useLearnerLabel();
  return (learner) =>
    label(
      learner,
      list.findIndex((each) => each.id === learner.id),
    );
}

/** The question: everybody who learns here, with the stars each would gain, and somebody new. */
function Whose({
  choices,
  onKeep,
}: {
  readonly choices: readonly Choice[];
  readonly onKeep: (learner: string | null) => void;
}) {
  const words = useWords();
  const name = useName();
  const full = choices.length >= MAX_LEARNERS;
  return (
    <div role="group" aria-labelledby="stars-whose-title" data-testid="stars-whose">
      <h3 id="stars-whose-title" className="stars-question">
        {words('stars.whose')}
      </h3>
      <div className="stars-choices">
        {choices.map(({ learner, gains, likely }) => (
          <button
            key={learner.id}
            type="button"
            className={`learner-chip${likely ? ' stars-likely' : ''}`}
            onClick={() => onKeep(learner.id)}
            data-testid={`stars-for-${learner.id}`}
            data-likely={likely}
            data-gains={gains}
          >
            <LearnerFace face={faceOf(learner)} />
            <span className="learner-name">{name(learner)}</span>
            <span className="visually-hidden">
              {gains > 0 ? words('stars.gains', { n: gains }) : words('stars.hasAll')}
            </span>
            <span className="stars-gain" aria-hidden="true">
              {gains > 0 ? (
                <>
                  +{gains} <Icon name="star" />
                </>
              ) : (
                <Icon name="check" />
              )}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="learner-chip stars-new"
          onClick={() => onKeep(null)}
          disabled={full}
          data-testid="stars-new"
        >
          <span className="stars-new-mark">
            <Icon name="plus" />
          </span>
          {words('learners.new')}
        </button>
      </div>
      {full && <p className="field-hint">{words('learners.full', { n: MAX_LEARNERS })}</p>}
    </div>
  );
}

/** Done: who has them, and how many more that is. */
function Kept({ taken, onClose }: { readonly taken: StarsTaken; readonly onClose: () => void }) {
  const words = useWords();
  const name = useName();
  const said = useRef<HTMLParagraphElement>(null);
  // The button that was pressed is gone: the keyboard and a screen reader go on from here.
  useEffect(() => said.current?.focus(), []);
  return (
    <div className="stars-offer" data-testid="stars-kept" data-gained={taken.gained}>
      <p className="stars-held" tabIndex={-1} ref={said}>
        <span className="stars-held-face">
          <LearnerFace face={faceOf(taken.learner)} />
        </span>
        <span className="stars-held-count stars-held-stars">
          +{taken.gained} <Icon name="star" />
        </span>
        <span className="stars-now">{words('stars.kept', { name: name(taken.learner) })}</span>
      </p>
      <div className="stars-answers">
        <button
          type="button"
          className="button button-primary stars-button"
          onClick={onClose}
          data-testid="stars-done"
        >
          {words('learners.ok')}
        </button>
      </div>
    </div>
  );
}

/**
 * Inside another app, such as LINE, stars would stay in that app (ADR 0049): the way out comes
 * before the question, and the link goes along.
 */
function OutFirst({ inApp }: { readonly inApp: InApp }) {
  const words = useWords();
  const way = useWayOut(inApp);
  return (
    <div className="notice stars-out" data-testid="stars-out" data-way={way.kind}>
      <p>
        {words('inApp.stars')}{' '}
        {words(way.kind === 'link' ? 'inApp.stars.link' : 'inApp.stars.menu')}
      </p>
      {way.kind === 'link' ? (
        <a
          className="button button-primary stars-button"
          href={way.href}
          onClick={way.press}
          data-testid="stars-out-open"
        >
          {words('inApp.open')}
        </a>
      ) : (
        <CopyAddress address={way.address} />
      )}
    </div>
  );
}

/**
 * A camera opens a link in the browser the device has chosen, which need not be the one the child
 * plays in: said in one line, with the link to take there.
 */
function OtherBrowser() {
  const words = useWords();
  const box = useRef<HTMLTextAreaElement>(null);
  const { result, copy } = useCopyBox(box);
  return (
    <p className="field-hint stars-stay">
      {words('stars.stay')}{' '}
      <button type="button" className="link-button" onClick={copy} data-testid="stars-copy">
        {words('share.copy')}
      </button>{' '}
      <span role="status">
        {result && words(result === 'copied' ? 'inApp.copied' : 'share.copyFailed')}
      </span>
      <textarea
        ref={box}
        className={result === 'refused' ? 'field-input share-link' : 'visually-hidden'}
        rows={1}
        readOnly
        tabIndex={result === 'refused' ? 0 : -1}
        aria-hidden={result === 'refused' ? undefined : true}
        aria-label={words('share.theLink')}
        value={window.location.href}
      />
    </p>
  );
}
