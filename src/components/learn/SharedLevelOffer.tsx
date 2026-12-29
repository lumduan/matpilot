'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { useLocale } from '@/hooks/useLocale';
import type { Imported } from '@/hooks/useOwnLevels';
import { goalSentence, versionsOf, type OwnLevel } from '@/lib/learn/own-level';
import { plainNamer, say } from '@/lib/learn/said';
import { KIND_WORDS } from './own-kind';
import { SceneDrawing } from './SceneDrawing';

/** Whether the level's solution passed here, or need not: then there is nothing to say of it. */
const provedHere = (proof: Extract<Imported, { ok: true }>['proof']) =>
  proof === null || proof.key === 'own.proof.held' || proof.key === 'own.proof.keptOwn';

/**
 * A level that came with the address (ADR 0042, amended 2026-12-29): its picture, its name and its
 * goal, and one press to play it. Nothing of it ran or was kept before that press; then its maker's
 * solution is run here (ADR 0023 D11), and the level is kept beside the others.
 */
export function SharedLevelOffer({
  level,
  keep,
  onPlay,
  onDismiss,
}: {
  readonly level: OwnLevel;
  /** Keeps it in this browser, its proof run again. */
  readonly keep: (level: OwnLevel) => Promise<Imported>;
  /** Goes to the level kept here, by its id. */
  readonly onPlay: (id: string) => void;
  readonly onDismiss: () => void;
}) {
  const { locale, words } = useLocale();
  const namer = plainNamer(locale);
  const [state, setState] = useState<
    | { readonly kind: 'offer' }
    | { readonly kind: 'opening' }
    /** Kept, but not solved here: said before it is played. */
    | { readonly kind: 'unproved'; readonly id: string; readonly text: string }
    | { readonly kind: 'not-kept'; readonly text: string }
  >({ kind: 'offer' });
  const guide = level.kind === 'guide';
  const kind = KIND_WORDS[level.kind];
  const versions = versionsOf(level).length;
  const madeBy = level.madeBy.trim();
  const title = level.title.trim();

  const open = async () => {
    setState({ kind: 'opening' });
    const kept = await keep(level);
    if (!kept.ok) setState({ kind: 'not-kept', text: say(kept.said, namer) });
    else if (provedHere(kept.proof)) onPlay(kept.level.id);
    else setState({ kind: 'unproved', id: kept.level.id, text: say(kept.proof!, namer) });
  };

  return (
    <section
      className="shared-level"
      aria-labelledby="shared-level-title"
      data-testid="shared-level"
    >
      {!guide && (
        <div className="shared-level-picture">
          <SceneDrawing
            scene={level.scene}
            start={level.start}
            maxHeight="var(--shared-level-height)"
            label={words('own.matOf', { title })}
          />
        </div>
      )}
      <div className="shared-level-words">
        <p className="learn-unit">{words('share.level.forYou')}</p>
        <h1 id="shared-level-title">{title}</h1>
        {(madeBy || kind || versions > 1) && (
          <p className="shared-level-about">
            {[
              madeBy && words('own.madeBy', { name: madeBy }),
              kind && words(kind),
              versions > 1 && words('thumb.mats', { n: versions }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        <p className="shared-level-goal">
          {level.goal.trim() || (guide ? words('own.guideGoal') : goalSentence(level, locale))}
        </p>
        {state.kind === 'unproved' && (
          <p className="notice notice-warn" role="alert" data-testid="shared-level-unproved">
            {state.text}
          </p>
        )}
        {state.kind === 'not-kept' && (
          <p className="notice notice-error" role="alert" data-testid="shared-level-not-kept">
            {state.text}{' '}
            <Link href="/learn#your-levels" className="link-button">
              {words('own.title')}
            </Link>
          </p>
        )}
        <div className="shared-level-answers">
          <button
            type="button"
            className="button button-primary shared-level-play"
            onClick={() => (state.kind === 'unproved' ? onPlay(state.id) : void open())}
            disabled={state.kind === 'opening'}
            data-testid="shared-level-play"
          >
            {state.kind === 'opening' ? (
              words('own.opening')
            ) : (
              <>
                <Icon name="play" /> {words('own.play')}
              </>
            )}
          </button>
          {state.kind !== 'unproved' && (
            <button
              type="button"
              className="button"
              onClick={onDismiss}
              disabled={state.kind === 'opening'}
              data-testid="shared-level-dismiss"
            >
              {words('share.level.notNow')}
            </button>
          )}
        </div>
        {state.kind !== 'unproved' && (
          <p className="field-hint shared-level-keeps">{words('share.level.keeps')}</p>
        )}
      </div>
    </section>
  );
}
