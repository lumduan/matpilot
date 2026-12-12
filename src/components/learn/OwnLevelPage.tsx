'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { StudioBrand } from '@/components/StudioNav';
import { useOwnLevels, type OwnLevelsStore } from '@/hooks/useOwnLevels';
import type { ControllerTape } from '@/lib/controller/tape';
import {
  fingerprint,
  isProved,
  levelProblems,
  levelTypes,
  makerHref,
  needsProof,
  ownToLevel,
  provedBest,
  readsController,
  sameTape,
  withProof,
  type OwnLevel,
} from '@/lib/learn/own-level';
import { notOffered } from '@/lib/learn/own-blocks';
import { readOwnLevel } from '@/lib/learn/own-file';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { LevelPlayer } from './LevelPlayer';
import { LanguageMenu } from '@/components/LanguageMenu';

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
        <StudioBrand current="learn" />
        <LanguageMenu />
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
              <Icon name="pencil" /> Finish it in the maker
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
  // The level as it was when the page opened: proving it, or giving it a starting program or a
  // recording, changes the kept level but not the one being played.
  const [level] = useState(() => ownToLevel(own));
  const [played] = useState(() => own);
  const [unproved] = useState(() => needsProof(own) && !isProved(own));
  const [saved, setSaved] = useState<string | null>(null);
  /** The last pass here: its program and the recording it was driven by (D14). */
  const lastPass = useRef<{ program: WorkspaceState; tape: ControllerTape | null } | null>(null);
  const live = store.levels.find((each) => each.id === own.id) ?? own;
  /**
   * Whether `latest` is the level as it is played here. A starting program or a recording kept
   * here since (Use these blocks, Use this recording) is not a change to what is played, though
   * the fingerprint has a predict level's program and a level's recording.
   */
  const asPlayed = (latest: OwnLevel) =>
    fingerprint({ ...latest, program: played.program, controller: played.controller }) ===
    fingerprint(played);
  const liveProved = isProved(live) && asPlayed(live);
  const best = liveProved ? provedBest(live) : null;

  /** Blocks in a program that the level does not offer (left in the editor from before). */
  const extra = (program: WorkspaceState) => notOffered(program, levelTypes(played));

  /**
   * The level proved by a pass, if the pass can prove it: its own blocks, a predict level's own
   * starting program (D13), and the level's own recording (D14). Words for the note otherwise.
   */
  const proofOf = async (
    latest: OwnLevel,
    program: WorkspaceState,
    tape: ControllerTape | null,
  ): Promise<OwnLevel | string> => {
    if (extra(program).length > 0) {
      return 'This program has a block the level does not offer, left from before, so it cannot prove the level. Take it out and pass again.';
    }
    if (latest.kind === 'predict') {
      const { sameProgram } = await import('@/lib/learn/own-proof');
      if (!latest.program || !sameProgram(program, latest.program)) {
        return 'A Predict level is proved by its starting program, run as it is. Press “Use these blocks as the starting program” first, or Start over, then choose and run it.';
      }
    }
    if (readsController(latest) && !sameTape(tape, latest.controller)) {
      return latest.controller
        ? 'This run was driven by your own recording, so it proves nothing: to make it the level’s, press “Use this recording for the level”.'
        : 'The level has no recording yet: press “Use this recording for the level”, and this pass proves it.';
    }
    return withProof(latest, program, new Date().toISOString());
  };

  const onPassed = async (program: WorkspaceState, tape: ControllerTape | null) => {
    lastPass.current = { program, tape };
    const latest = store.get(own.id);
    // Only for the level as tried: not when it was changed since, in another tab.
    if (!latest || !asPlayed(latest)) return;
    const proved = await proofOf(latest, program, tape);
    if (typeof proved === 'string') setSaved(proved);
    else if (proved !== latest && !store.save(proved)) {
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
    // A Build it level with a program is a Fix the bug level, unless its program is there to
    // fill in: blocks of your own, as unit 5's (D15).
    const kind = latest.kind === 'build' && latest.functions.length === 0 ? 'fix' : latest.kind;
    const ok = store.save({ ...latest, program, kind, updatedAt: new Date().toISOString() });
    setSaved(
      !ok
        ? 'This browser would not keep it. Allow site data, then try again.'
        : `Kept as the level’s starting program (${blocks === 1 ? 'one block' : `${blocks} blocks`}).${
            kind !== latest.kind ? ' The level is now a Fix the bug level.' : ''
          } Players start with it. Here, your own last program stays: Start over shows the starting program.`,
    );
  };

  /** The drive recorded here, kept as the level's recording; a pass with it proves the level. */
  const keepRecording = async (tape: ControllerTape) => {
    const latest = store.get(own.id);
    if (!latest) return;
    let next: OwnLevel = { ...latest, controller: tape, updatedAt: new Date().toISOString() };
    // Kept only as the file's check would read it, so the level can be kept and shared.
    const read = readOwnLevel(JSON.parse(JSON.stringify(next)));
    if (!read.ok) {
      setSaved(`This recording cannot be kept: ${read.message}`);
      return;
    }
    let proved = false;
    const pass = lastPass.current;
    if (pass && pass.tape === tape && asPlayed(latest)) {
      const withIt = await proofOf(next, pass.program, tape);
      if (typeof withIt !== 'string') {
        proved = isProved(withIt);
        next = withIt;
      }
    }
    const moments = tape.length;
    setSaved(
      !store.save(next)
        ? 'This browser would not keep it. Allow site data, then try again.'
        : `Kept as the level’s recording (${moments} moments): every player’s program is driven by it.${
            proved ? ' Your pass with it proves the level.' : ' Pass the level with it to prove it.'
          }`,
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
          ? { href: makerHref(own.id), label: 'Back to the maker', icon: 'pencil' }
          : { href: '/learn#your-levels', label: 'Back to all levels' },
        back: trying
          ? { href: makerHref(own.id), label: 'Back to the maker', icon: 'pencil' }
          : { href: '/learn#your-levels', label: 'All levels' },
        unproved,
      }}
      recordable={trying && readsController(own)}
      note={
        trying && own.kind === 'guide' ? (
          <div className="notice notice-ok learn-try-note" data-testid="learn-try-note">
            <p>
              <strong>Trying your guide.</strong> Tick its steps as players will. A guide needs no
              proof: it passes when every step is ticked.
            </p>
          </div>
        ) : trying ? (
          <div className="notice notice-ok learn-try-note" data-testid="learn-try-note">
            <p>
              <strong>Trying your level.</strong> Pass it to show it can be done: the program you
              pass with sets its three stars, and the fewer blocks the better.
              {level.trials && ' It must pass every version of the mat.'}
              {level.prediction && ' Choose the answer as a player would.'}
              {readsController(own) &&
                (own.controller ? (
                  ' Its programs are driven by its recording.'
                ) : (
                  <>
                    {' '}
                    Record a drive with a controller plugged into the computer (
                    <Icon name="controller" /> Record my own drive), and keep it for the level.
                  </>
                ))}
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
      onPassed={trying ? (program, _blocks, tape) => void onPassed(program, tape) : undefined}
      actions={
        trying && own.kind !== 'guide'
          ? (program, ownTape) => (
              <>
                <button
                  type="button"
                  className="button"
                  disabled={!program || programShape(program).blocks.length === 0}
                  onClick={() => keepAsStart(program)}
                  data-testid="learn-use-as-start"
                >
                  Use these blocks as the starting program
                </button>
                {ownTape && readsController(own) && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => void keepRecording(ownTape)}
                    data-testid="learn-use-recording"
                  >
                    Use this recording for the level
                  </button>
                )}
              </>
            )
          : undefined
      }
    />
  );
}
