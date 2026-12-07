'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GitHubSettingsDialog } from '@/components/blocks/GitHubSettingsDialog';
import { FileLoadDialog } from '@/components/files/FileLoadDialog';
import { Icon } from '@/components/Icon';
import { useGitHub } from '@/hooks/useGitHub';
import { useOwnLevels } from '@/hooks/useOwnLevels';
import { LEVEL_FILES } from '@/lib/github/files';
import { MAX_LEVEL_FILE_BYTES } from '@/lib/learn/own-file';
import { isProved, makerHref, needsProof, newOwnLevel, playHref } from '@/lib/learn/own-level';
import { MAX_OWN_LEVELS } from '@/lib/learn/own-store';
import { levelProgress, type Progress } from '@/lib/learn/progress';
import { SceneDrawing } from './SceneDrawing';
import { Stars } from './Stars';

/** As the course's pictures say them (./LevelThumb.tsx); a Build it level has none. */
const KIND_WORDS = {
  build: null,
  fix: 'fix the bug',
  challenge: 'challenge',
  predict: 'predict',
  guide: 'with the real robot',
} as const;

/**
 * Your levels, on the map (ADR 0023): make a level, load one someone made (a file, or the team's
 * GitHub), and each level made or loaded in this browser, to play or to change.
 */
export function OwnLevels({ progress }: { progress: Progress }) {
  const router = useRouter();
  const store = useOwnLevels();
  const github = useGitHub();
  const [dialog, setDialog] = useState<'load' | 'github' | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; id?: string } | null>(null);

  const make = () => {
    const level = newOwnLevel(store.newId(), new Date().toISOString());
    if (store.save(level)) router.push(makerHref(level.id));
    else
      setNotice({
        ok: false,
        text: 'This browser would not keep a new level. Allow site data, then try again.',
      });
  };

  return (
    <section
      className="learn-unit-row learn-own"
      id="your-levels"
      aria-labelledby="unit-own"
      data-testid="learn-own"
    >
      <h3 id="unit-own">
        <span className="learn-unit-number">★</span> Your levels
      </h3>
      <p className="learn-unit-about">
        Make a level for a friend to solve, or load one someone made: from a file, or from your
        team’s GitHub. Save yours the same ways to share it. To start from a level above, open it
        and press <Icon name="pencil" /> Make your own version.
      </p>
      <div className="button-row learn-own-actions">
        <button
          type="button"
          className="button button-small button-primary"
          onClick={make}
          disabled={!store.loaded || store.full}
          data-testid="learn-own-make"
        >
          <Icon name="plus" /> Make a level
        </button>
        <button
          type="button"
          className="button button-small"
          onClick={() => setDialog('load')}
          disabled={!store.loaded}
          data-testid="learn-own-load"
        >
          Load a level…
        </button>
      </div>
      {store.full && (
        <p className="field-hint">
          This browser keeps up to {MAX_OWN_LEVELS} levels: delete one to make another.
        </p>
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
              <Icon name="play" /> Play it
            </Link>
          )}
        </p>
      )}
      {store.levels.length === 0 ? (
        store.loaded && <p className="learn-coming">None yet.</p>
      ) : (
        <ol className="learn-bubbles">
          {store.levels.map((level) => {
            const mine = levelProgress(progress, level.id);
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
                      label={`The mat of ${level.title}`}
                    />
                    {KIND_WORDS[level.kind] && (
                      <span className="learn-thumb-kind">{KIND_WORDS[level.kind]}</span>
                    )}
                    {needsProof(level) && !isProved(level) && (
                      <span className="learn-thumb-idea">not solved yet</span>
                    )}
                  </span>
                  <span className="learn-bubble-title">
                    {level.title}
                    {level.trials.length > 0 && (
                      <span className="learn-own-by"> · {level.trials.length + 1} mats</span>
                    )}
                    {level.madeBy.trim() && (
                      <span className="learn-own-by"> · by {level.madeBy.trim()}</span>
                    )}
                  </span>
                  {mine.passed && <Stars count={mine.stars} label="your best" />}
                </Link>
                <Link
                  href={makerHref(level.id)}
                  className="link-button learn-own-edit"
                  data-testid={`learn-own-edit-${level.id}`}
                >
                  <Icon name="pencil" /> Change it
                </Link>
              </li>
            );
          })}
        </ol>
      )}
      {dialog === 'load' && (
        <FileLoadDialog
          title="Load a level"
          kind={LEVEL_FILES}
          github={github}
          maxBytes={MAX_LEVEL_FILE_BYTES}
          openingLabel="Opening and checking…"
          open={async (text) => {
            const placed = await store.importText(text);
            if (!placed.ok) return placed;
            const opened =
              placed.was === 'same'
                ? `“${placed.level.title}” is already here.`
                : placed.was === 'kept-both'
                  ? `Opened “${placed.level.title}”. It differs from the level of the same name here, so both are kept.`
                  : `Opened “${placed.level.title}”.`;
            setNotice({
              ok: true,
              id: placed.level.id,
              text: placed.proof ? `${opened} ${placed.proof}` : opened,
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
