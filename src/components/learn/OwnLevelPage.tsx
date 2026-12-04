'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { StudioNav } from '@/components/StudioNav';
import { useOwnLevels, type OwnLevelsStore } from '@/hooks/useOwnLevels';
import {
  fingerprint,
  isProved,
  levelProblems,
  makerHref,
  ownToLevel,
  provedBest,
  withProof,
  type OwnLevel,
} from '@/lib/learn/own-level';
import { allowedTypes, notOffered } from '@/lib/learn/own-blocks';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { PROJECT_NAME } from '@/lib/project';
import { LevelPlayer } from './LevelPlayer';

/**
 * A made level, played (ADR 0023): the level named in the address, from this browser, on the
 * course's level page. With `try=1` its maker is trying it: a pass proves it, and its program can
 * become the level's starting program.
 */
export function OwnLevelPage() {
  const params = useSearchParams();
  const id = params.get('level') ?? '';
  const trying = params.get('try') === '1';
  const store = useOwnLevels();
  const own = store.loaded ? store.get(id) : null;
  // A level a goal of which still has no zone (or that is otherwise half-made) cannot be played.
  // Its maker can try a Fix the bug or Predict level without its starting program, to make it.
  const unfinished = own ? levelProblems(own, null, trying) : [];
  if (own && unfinished.length === 0) {
    return <OwnLevelPlay key={`${own.id}-${trying}`} own={own} trying={trying} store={store} />;
  }
  return (
    <main className="learn-level" data-testid="learn-level-missing">
      <header className="studio-bar">
        <div className="studio-brand">
          <Link href="/" className="studio-home" title={`Back to ${PROJECT_NAME}`}>
            {PROJECT_NAME}
          </Link>
          <StudioNav current="learn" />
        </div>
      </header>
      {own && (
        <div className="learn-map-body" data-testid="learn-level-unfinished">
          <div className="notice notice-warn" role="alert">
            <p>“{own.title}” is not finished yet:</p>
            <ul>
              {unfinished.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
          <div className="button-row">
            <Link href={makerHref(own.id)} className="button button-primary">
              ✏️ Finish it in the maker
            </Link>
            <Link href="/learn#your-levels" className="button">
              Back to all levels
            </Link>
          </div>
        </div>
      )}
      {store.loaded && !own && (
        <div className="learn-map-body">
          <p className="notice notice-warn" role="alert">
            This level is not in this browser. A level someone made is opened from its file: on the
            map, press Load a level, from this computer or from your team’s GitHub.
          </p>
          <Link href="/learn#your-levels" className="button">
            Back to all levels
          </Link>
        </div>
      )}
    </main>
  );
}

function OwnLevelPlay({
  own,
  trying,
  store,
}: {
  own: OwnLevel;
  trying: boolean;
  store: OwnLevelsStore;
}) {
  // The level as it was when the page opened: proving it, or giving it a starting program, changes
  // the kept level but not the one being played.
  const [level] = useState(() => ownToLevel(own));
  const [played] = useState(() => own);
  const [unproved] = useState(() => !isProved(own));
  const [saved, setSaved] = useState<string | null>(null);
  const live = store.levels.find((each) => each.id === own.id) ?? own;
  /**
   * Whether `latest` is the level as it is played here. A starting program kept here since (Use
   * these blocks) is not a change to what is played, though a predict level's fingerprint has it.
   */
  const asPlayed = (latest: OwnLevel) =>
    fingerprint({ ...latest, program: played.program }) === fingerprint(played);
  const liveProved = isProved(live) && asPlayed(live);
  const best = liveProved ? provedBest(live) : null;

  /** Blocks in a program that the level does not offer (left in the editor from before). */
  const extra = (program: WorkspaceState) =>
    notOffered(program, allowedTypes(played.blocks, played.variables));

  const onPassed = async (program: WorkspaceState) => {
    const latest = store.get(own.id);
    // Only for the level as tried: not when it was changed since, in another tab.
    if (!latest || !asPlayed(latest)) return;
    if (extra(program).length > 0) {
      setSaved(
        'This program has a block the level does not offer, left from before, so it cannot prove the level. Take it out and pass again.',
      );
      return;
    }
    // A predict level is proved by its own starting program, run as it is (D13).
    if (latest.kind === 'predict') {
      const { sameProgram } = await import('@/lib/learn/own-proof');
      if (!latest.program || !sameProgram(program, latest.program)) {
        setSaved(
          'A Predict level is proved by its starting program, run as it is. Press “Use these blocks as the starting program” first, or Start over, then choose and run it.',
        );
        return;
      }
    }
    const proved = withProof(latest, program, new Date().toISOString());
    if (proved !== latest && !store.save(proved)) {
      setSaved('This browser would not keep the proof. Allow site data, then try again.');
    }
  };

  const keepAsStart = (program: WorkspaceState | null) => {
    const latest = store.get(own.id);
    if (!latest || !program) return;
    if (extra(program).length > 0) {
      setSaved(
        'This program has a block the level does not offer, left from before. Take it out first, or offer that block in the maker.',
      );
      return;
    }
    const blocks = programShape(program).blocks.length;
    const kind = latest.kind === 'build' ? 'fix' : latest.kind;
    const ok = store.save({ ...latest, program, kind, updatedAt: new Date().toISOString() });
    setSaved(
      !ok
        ? 'This browser would not keep it. Allow site data, then try again.'
        : `Kept as the level’s starting program (${blocks === 1 ? 'one block' : `${blocks} blocks`}).${
            kind !== latest.kind ? ' The level is now a Fix the bug level.' : ''
          } Players start with it. Here, your own last program stays: Start over shows the starting program.`,
    );
  };

  const madeBy = own.madeBy.trim();
  return (
    <LevelPlayer
      level={level}
      place={{
        line: madeBy ? `Your levels · Made by ${madeBy}` : 'Your levels',
        number: null,
        next: trying
          ? { href: makerHref(own.id), label: '✏️ Back to the maker' }
          : { href: '/learn#your-levels', label: 'Back to all levels' },
        back: trying
          ? { href: makerHref(own.id), label: '✏️ Back to the maker' }
          : { href: '/learn#your-levels', label: 'All levels' },
        unproved,
      }}
      note={
        trying ? (
          <div className="notice notice-ok learn-try-note" data-testid="learn-try-note">
            <p>
              <strong>Trying your level.</strong> Pass it to show it can be done: the program you
              pass with sets its three stars, and the fewer blocks the better.
              {level.trials && ' It must pass every version of the mat.'}
              {level.prediction && ' Choose the answer as a player would.'}
            </p>
            <p data-testid="learn-try-proof">
              {best !== null
                ? `✓ Solved in ${best === 1 ? 'one block' : `${best} blocks`}: three stars at that many or fewer.`
                : 'Not solved yet.'}
            </p>
            {saved && <p role="status">{saved}</p>}
          </div>
        ) : unproved ? (
          <p className="field-hint" data-testid="learn-unproved">
            Its maker has not solved this level yet.
          </p>
        ) : null
      }
      onPassed={trying ? (program) => void onPassed(program) : undefined}
      actions={
        trying
          ? (program) => (
              <button
                type="button"
                className="button"
                disabled={!program || programShape(program).blocks.length === 0}
                onClick={() => keepAsStart(program)}
                data-testid="learn-use-as-start"
              >
                Use these blocks as the starting program
              </button>
            )
          : undefined
      }
    />
  );
}
