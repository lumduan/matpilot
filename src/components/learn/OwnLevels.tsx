'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileLoadDialog } from '@/components/files/FileLoadDialog';
import { GoneNotice } from '@/components/GoneNotice';
import { Icon } from '@/components/Icon';
import { useGitHub } from '@/hooks/useGitHub';
import { useLocale } from '@/hooks/useLocale';
import { useMakeLevel } from '@/hooks/useMakeLevel';
import { useOwnLevels } from '@/hooks/useOwnLevels';
import { LEVEL_FILES } from '@/lib/github/files';
import { MAX_LEVEL_FILE_BYTES } from '@/lib/learn/own-file';
import { isProved, makerHref, needsProof, playHref } from '@/lib/learn/own-level';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';
import { levelProgress, type Progress } from '@/lib/learn/progress';
import { plainNamer, say } from '@/lib/learn/said';
import { KIND_WORDS } from './own-kind';
import { SceneDrawing } from './SceneDrawing';
import { ShareLevelButton } from './ShareLevelButton';
import { Stars } from './Stars';

/**
 * Your levels, on the map (ADR 0023): make a level, load one someone made (a file, or the team's
 * GitHub), and each level made or loaded in this browser, to play or to change.
 */
export function OwnLevels({ progress }: { progress: Progress }) {
  const store = useOwnLevels();
  const newLevel = useMakeLevel();
  const github = useGitHub();
  const { locale, words } = useLocale();
  const namer = plainNamer(locale);
  const [dialog, setDialog] = useState<'load' | 'github' | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; id?: string } | null>(null);

  // What was deleted is shown until the map is left. (React mounts a part twice while it is being
  // written: only one that stays away has left.)
  const { forgetGone } = store;
  const leaving = useRef<number | undefined>(undefined);
  useEffect(() => {
    window.clearTimeout(leaving.current);
    return () => {
      leaving.current = window.setTimeout(forgetGone, 0);
    };
  }, [forgetGone]);

  const make = () => {
    if (!newLevel.make()) setNotice({ ok: false, text: words('own.notKeptNew') });
  };

  return (
    <section
      className="learn-unit-row learn-own"
      id="your-levels"
      aria-labelledby="unit-own"
      data-testid="learn-own"
    >
      <h3 id="unit-own">
        <span className="learn-unit-number">★</span> {words('own.title')}
      </h3>
      <p className="learn-unit-about">{words('own.about')}</p>
      <div className="button-row learn-own-actions">
        <button
          type="button"
          className="button button-small button-primary"
          onClick={make}
          disabled={!newLevel.ready}
          data-testid="learn-own-make"
        >
          <Icon name="plus" /> {words('own.make')}
        </button>
        <button
          type="button"
          className="button button-small"
          onClick={() => setDialog('load')}
          disabled={!store.loaded}
          data-testid="learn-own-load"
        >
          {words('own.load')}
        </button>
      </div>
      {store.full && <p className="field-hint">{words('own.fullHint', { n: MAX_OWN_LEVELS })}</p>}
      {store.gone && !store.full && (
        <GoneNotice
          text={words('own.deleted', { title: store.gone.title })}
          onUndo={() => {
            const title = store.gone?.title ?? '';
            setNotice(
              store.putBack()
                ? { ok: true, text: words('undo.back', { name: title }) }
                : { ok: false, text: words('own.notKept') },
            );
          }}
          testId="learn-own-gone"
        />
      )}
      {notice && (
        <p
          className={`notice ${notice.ok ? 'notice-ok' : 'notice-error'}`}
          role="status"
          data-testid="learn-own-note"
        >
          {notice.text}{' '}
          {notice.id && (
            <Link href={playHref(notice.id)} className="link-button">
              <Icon name="play" /> {words('own.play')}
            </Link>
          )}
        </p>
      )}
      {store.levels.length === 0 ? (
        store.loaded && <p className="learn-coming">{words('own.none')}</p>
      ) : (
        <ol className="learn-bubbles">
          {store.levels.map((level) => {
            const mine = levelProgress(progress, level.id);
            const kind = KIND_WORDS[level.kind];
            return (
              <li key={level.id} className="learn-own-level">
                <Link
                  href={playHref(level.id)}
                  className={`learn-bubble learn-bubble-${mine.passed ? 'passed' : 'to-do'}`}
                  data-testid={`learn-own-${level.id}`}
                >
                  <span className="learn-thumb learn-own-thumb">
                    <SceneDrawing
                      className="learn-thumb-picture"
                      fill
                      scene={level.scene}
                      start={level.start}
                      label={words('own.matOf', { title: level.title })}
                    />
                    {kind && <span className="learn-thumb-kind">{words(kind)}</span>}
                    {needsProof(level) && !isProved(level) && (
                      <span className="learn-thumb-idea">{words('own.notSolved')}</span>
                    )}
                  </span>
                  <span className="learn-bubble-title">
                    {level.title}
                    {level.trials.length > 0 && (
                      <span className="learn-own-by">
                        {' '}
                        · {words('thumb.mats', { n: level.trials.length + 1 })}
                      </span>
                    )}
                    {level.madeBy.trim() && (
                      <span className="learn-own-by">
                        {' '}
                        · {words('own.by', { name: level.madeBy.trim() })}
                      </span>
                    )}
                  </span>
                  {mine.passed && <Stars count={mine.stars} label="best" />}
                </Link>
                <span className="own-level-links">
                  <Link
                    href={makerHref(level.id)}
                    className="link-button learn-own-edit"
                    data-testid={`learn-own-edit-${level.id}`}
                  >
                    <Icon name="pencil" /> {words('own.change')}
                  </Link>
                  <ShareLevelButton
                    level={level}
                    className="link-button learn-own-edit"
                    onSave={() => store.exportFile(level)}
                  />
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {dialog === 'load' && (
        <FileLoadDialog
          title={words('own.loadTitle')}
          kind={LEVEL_FILES}
          github={github}
          maxBytes={MAX_LEVEL_FILE_BYTES}
          openingLabel={words('own.opening')}
          open={async (text) => {
            const placed = await store.importText(text);
            if (!placed.ok) return { ...placed, message: say(placed.said, namer) };
            const title = placed.level.title;
            const opened =
              placed.was === 'same'
                ? words('own.already', { title })
                : placed.was === 'kept-both'
                  ? words('own.openedBoth', { title })
                  : words('own.opened', { title });
            setNotice({
              ok: true,
              id: placed.level.id,
              text: placed.proof ? `${opened} ${say(placed.proof, namer)}` : opened,
            });
            return { ok: true, id: placed.level.id, name: placed.level.title };
          }}
          onOpened={() => setDialog(null)}
          onClose={() => setDialog(null)}
          onSetUpGitHub={() => setDialog('github')}
        />
      )}
      {dialog === 'github' && (
        <GitHubSettingsDialog github={github} onClose={() => setDialog('load')} />
      )}
    </section>
  );
}
