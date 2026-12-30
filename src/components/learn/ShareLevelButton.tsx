'use client';

import Link from 'next/link';
import { ButtonPicture } from '@/components/ButtonPicture';
import { useState } from 'react';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { LinkDialog } from '@/components/LinkDialog';
import { useLocale } from '@/hooks/useLocale';
import { useLevelLink } from '@/hooks/useShareLevel';
import {
  beforeSharing,
  levelProblemsSaid,
  makerHref,
  playHref,
  type Outline,
  type OwnLevel,
} from '@/lib/learn/own-level';
import { plainNamer, say } from '@/lib/learn/said';

/**
 * Share a level someone made here (ADR 0042, amended 2026-12-29), in the level maker's bar and
 * beside the level on the map: a link and a QR code that hold the level. It is greyed while the
 * level is not finished or not solved by its maker, and says so; pressed then, it says so again,
 * where no tooltip shows, and leads to what is still to do.
 */
export function ShareLevelButton({
  level,
  outline = null,
  className,
  onSave,
  inMaker = false,
  leaving,
}: {
  readonly level: OwnLevel;
  readonly outline?: Outline | null;
  readonly className: string;
  /** Saves the level as a file, for one too big for a link. */
  readonly onSave: () => void;
  readonly inMaker?: boolean;
  /** Before going to Try it: keeps the level's last change. */
  readonly leaving?: () => void;
}) {
  const { words } = useLocale();
  const [open, setOpen] = useState(false);
  const todo = beforeSharing(level, outline);
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        className={className}
        // Not `disabled`: it can still be pressed, to hear why.
        aria-disabled={todo !== null}
        title={words(
          todo === 'solve'
            ? 'share.level.solveFirst'
            : todo === 'finish'
              ? 'share.level.finishFirst'
              : 'share.level.buttonTitle',
        )}
        onClick={() => setOpen(true)}
        data-testid={inMaker ? 'maker-share' : `learn-own-share-${level.id}`}
      >
        <ButtonPicture name="share" />
        <span className="share-level-word">{words('share.button')}</span>
      </button>
      {open &&
        (todo === null ? (
          <ShareLevelDialog
            level={level}
            onClose={close}
            onSave={() => {
              close();
              onSave();
            }}
          />
        ) : (
          <NotYetDialog
            level={level}
            outline={outline}
            inMaker={inMaker}
            leaving={leaving}
            onClose={close}
          />
        ))}
    </>
  );
}

const nameOf = (level: OwnLevel, fallback: string) => level.title.trim() || fallback;

function ShareLevelDialog({
  level,
  onClose,
  onSave,
}: {
  readonly level: OwnLevel;
  readonly onClose: () => void;
  readonly onSave: () => void;
}) {
  const { words } = useLocale();
  const share = useLevelLink(level);
  const name = nameOf(level, words('make.myLevel'));
  const madeBy = level.madeBy.trim();
  return (
    <LinkDialog
      title={words('share.title', { name })}
      name={name}
      share={share}
      tooBigQr="share.level.tooBigQr"
      onClose={onClose}
      onSave={onSave}
    >
      <p>
        {words('share.level.holds')}
        {madeBy && ` ${words('share.level.madeBy', { name: madeBy })}`}
      </p>
      <p>{words('share.level.anybody')}</p>
    </LinkDialog>
  );
}

/** What is still to do before the level can be shared, and the way there. */
function NotYetDialog({
  level,
  outline,
  inMaker,
  leaving,
  onClose,
}: {
  readonly level: OwnLevel;
  readonly outline: Outline | null;
  readonly inMaker: boolean;
  readonly leaving?: () => void;
  readonly onClose: () => void;
}) {
  const { locale, words } = useLocale();
  const problems = levelProblemsSaid(level, outline, false, locale);
  const canTry = levelProblemsSaid(level, outline, true, locale).length === 0;
  return (
    <Dialog
      title={words('share.title', { name: nameOf(level, words('make.myLevel')) })}
      onClose={onClose}
      testId="share-dialog"
    >
      <div className="share-refused" data-testid="share-not-yet">
        <p>{words(problems.length > 0 ? 'share.level.finishFirst' : 'share.level.solveFirst')}</p>
        {problems.length > 0 && (
          <ul>
            {problems.map((problem, index) => (
              <li key={index}>{say(problem, plainNamer(locale))}</li>
            ))}
          </ul>
        )}
        {canTry ? (
          <Link
            href={playHref(level.id, true)}
            className="button button-primary share-button"
            onClick={leaving}
            data-testid="share-try"
          >
            <Icon name="play" /> {words('make.try')}
          </Link>
        ) : (
          !inMaker && (
            <Link
              href={makerHref(level.id)}
              className="button button-primary share-button"
              data-testid="share-change"
            >
              <Icon name="pencil" /> {words('own.change')}
            </Link>
          )
        )}
      </div>
    </Dialog>
  );
}
