'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { StudioBrand } from '@/components/StudioNav';
import { useLocale } from '@/hooks/useLocale';
import { useOwnLevels, type OwnLevelsStore } from '@/hooks/useOwnLevels';
import { useSharedLevel } from '@/hooks/useShareLevel';
import type { ControllerTape } from '@/lib/controller/tape';
import type { WordKey } from '@/lib/i18n/words';
import {
  fingerprint,
  goalSentence,
  isProved,
  levelProblemsSaid,
  levelTypes,
  makerHref,
  needsProof,
  ownToLevel,
  playHref,
  provedBest,
  readsController,
  sameTape,
  withProof,
  type OwnLevel,
} from '@/lib/learn/own-level';
import { notOffered } from '@/lib/learn/own-blocks';
import { readOwnLevel } from '@/lib/learn/own-file';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { plainNamer, say } from '@/lib/learn/said';
import { LevelPlayer } from './LevelPlayer';
import { SharedLevelOffer } from './SharedLevelOffer';
import { LanguageMenu } from '@/components/LanguageMenu';

/**
 * A made level, played (ADR 0023): the level named in the address, from this browser, on the
 * course's level page. With `try=1` its maker is trying it: a pass proves it, and its program can
 * become the level's starting program. A level that came with the address itself (ADR 0042) is
 * offered first, whatever else the address names.
 */
export function OwnLevelPage() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get('level') ?? '';
  const trying = params.get('try') === '1';
  const store = useOwnLevels();
  const { locale, words } = useLocale();
  const shared = useSharedLevel();
  /** The level kept from the address, on the way to its page. */
  const [going, setGoing] = useState<string | null>(null);
  if (going !== null && going === id) setGoing(null);
  const own = store.loaded ? store.get(id) : null;
  if (shared.offered) {
    return (
      <PlainPage testId="learn-level-shared">
        <SharedLevelOffer
          key={shared.offered.level.id}
          level={shared.offered.level}
          keep={store.importLevel}
          onPlay={(kept) => {
            setGoing(kept);
            shared.done();
            router.replace(playHref(kept));
          }}
          onDismiss={() => {
            shared.done();
            if (!own) router.replace('/learn');
          }}
        />
      </PlainPage>
    );
  }
  if (shared.refused) {
    return (
      <PlainPage testId="learn-level-shared">
        <div className="learn-map-body">
          <p className="notice notice-warn" role="alert" data-testid="share-problem">
            {say(shared.refused, plainNamer(locale))}
          </p>
          <div className="button-row">
            <Link href="/learn" className="button button-primary" data-testid="share-to-levels">
              {words('level.allLevels')}
            </Link>
            {own && (
              <button type="button" className="button" onClick={shared.dismiss}>
                {words('blocks.dismiss')}
              </button>
            )}
          </div>
        </div>
      </PlainPage>
    );
  }
  // Nothing yet, while the address is read or left for the kept level's own.
  if (shared.reading || going !== null) {
    return <PlainPage testId="learn-level-shared" />;
  }
  // A level a goal of which still has no zone (or that is otherwise half-made) cannot be played.
  // Its maker can try a Fix the bug or Predict level without its starting program, to make it.
  const unfinished = own ? levelProblemsSaid(own, null, trying, locale) : [];
  if (own && unfinished.length === 0) {
    return <OwnLevelPlay key={`${own.id}-${trying}`} own={own} trying={trying} store={store} />;
  }
  return (
    <PlainPage testId="learn-level-missing">
      {own && (
        <div className="learn-map-body" data-testid="learn-level-unfinished">
          <div className="notice notice-warn" role="alert">
            <p>{words('own.unfinished', { title: own.title })}</p>
            <ul>
              {unfinished.map((problem, index) => (
                <li key={index}>{say(problem, plainNamer(locale))}</li>
              ))}
            </ul>
          </div>
          <div className="button-row">
            <Link href={makerHref(own.id)} className="button button-primary">
              <Icon name="pencil" /> {words('own.finish')}
            </Link>
            <Link href="/learn#your-levels" className="button">
              {words('level.backToAll')}
            </Link>
          </div>
        </div>
      )}
      {store.loaded && !own && (
        <div className="learn-map-body">
          <p className="notice notice-warn" role="alert">
            {words('own.missing')}
          </p>
          <Link href="/learn#your-levels" className="button">
            {words('level.backToAll')}
          </Link>
        </div>
      )}
    </PlainPage>
  );
}

/** The page round everything but a level being played. */
function PlainPage({
  testId,
  children,
}: {
  readonly testId: string;
  readonly children?: ReactNode;
}) {
  return (
    <main className="learn-level" data-testid={testId}>
      <header className="studio-bar">
        <StudioBrand current="learn" />
        <LanguageMenu />
      </header>
      {children}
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
  const { locale, words } = useLocale();
  // The level as it was when the page opened: proving it, or giving it a starting program or a
  // recording, changes the kept level but not the one being played.
  const [level] = useState(() => ownToLevel(own));
  const [played] = useState(() => own);
  const [unproved] = useState(() => needsProof(own) && !isProved(own));
  /** The last note of Try it, as a key of the word tables, so it follows the language shown. */
  const [saved, setSaved] = useState<{
    key: WordKey;
    values?: Record<string, string | number>;
  } | null>(null);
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
  /** "one block", "3 blocks". */
  const blocksWords = (n: number) => (n === 1 ? words('own.oneBlock') : words('own.blocks', { n }));

  /** Blocks in a program that the level does not offer (left in the editor from before). */
  const extra = (program: WorkspaceState) => notOffered(program, levelTypes(played));

  /**
   * The level proved by a pass, if the pass can prove it: its own blocks, a predict level's own
   * starting program (D13), and the level's own recording (D14). The note's words otherwise.
   */
  const proofOf = async (
    latest: OwnLevel,
    program: WorkspaceState,
    tape: ControllerTape | null,
  ): Promise<OwnLevel | WordKey> => {
    if (extra(program).length > 0) return 'own.try.extra';
    if (latest.kind === 'predict') {
      const { sameProgram } = await import('@/lib/learn/own-proof');
      if (!latest.program || !sameProgram(program, latest.program)) return 'own.try.predict';
    }
    if (readsController(latest) && !sameTape(tape, latest.controller)) {
      return latest.controller ? 'own.try.ownTape' : 'own.try.noTape';
    }
    return withProof(latest, program, new Date().toISOString());
  };

  const onPassed = async (program: WorkspaceState, tape: ControllerTape | null) => {
    lastPass.current = { program, tape };
    const latest = store.get(own.id);
    // Only for the level as tried: not when it was changed since, in another tab.
    if (!latest || !asPlayed(latest)) return;
    const proved = await proofOf(latest, program, tape);
    if (typeof proved === 'string') setSaved({ key: proved });
    else if (proved !== latest && !store.save(proved)) {
      setSaved({ key: 'own.try.notKeptProof' });
    }
  };

  const keepAsStart = (program: WorkspaceState | null) => {
    const latest = store.get(own.id);
    if (!latest || !program) return;
    if (extra(program).length > 0) {
      setSaved({ key: 'own.try.extraStart' });
      return;
    }
    const blocks = programShape(program).blocks.length;
    // A Build it level with a program is a Fix the bug level, unless its program is there to
    // fill in: blocks of your own, as unit 5's (D15).
    const kind = latest.kind === 'build' && latest.functions.length === 0 ? 'fix' : latest.kind;
    const ok = store.save({ ...latest, program, kind, updatedAt: new Date().toISOString() });
    setSaved(
      !ok
        ? { key: 'own.notKeptIt' }
        : {
            key: 'own.try.keptStart',
            values: { blocks, fix: kind !== latest.kind ? 1 : 0 },
          },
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
      setSaved({ key: 'own.try.badTape', values: { message: say(read.said, plainNamer(locale)) } });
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
    setSaved(
      !store.save(next)
        ? { key: 'own.notKeptIt' }
        : { key: 'own.try.keptTape', values: { n: tape.length, proved: proved ? 1 : 0 } },
    );
  };

  /** The note of Try it, in the language shown. */
  const savedWords = (note: NonNullable<typeof saved>): string => {
    const values = note.values ?? {};
    if (note.key === 'own.try.keptStart') {
      return words('own.try.keptStart', {
        blocks: blocksWords(Number(values.blocks)),
        fix: values.fix ? words('own.try.nowFix') : '',
      });
    }
    if (note.key === 'own.try.keptTape') {
      return words('own.try.keptTape', {
        n: values.n ?? 0,
        proof: words(values.proved ? 'own.try.tapeProved' : 'own.try.tapeToProve'),
      });
    }
    return words(note.key, values);
  };

  const madeBy = own.madeBy.trim();
  const yours = words('own.title');
  return (
    <LevelPlayer
      level={level}
      place={{
        line: madeBy ? `${yours} · ${words('own.madeBy', { name: madeBy })}` : yours,
        number: null,
        made: true,
        next: trying
          ? { href: makerHref(own.id), label: words('own.backToMaker'), icon: 'pencil' }
          : { href: '/learn#your-levels', label: words('level.backToAll') },
        back: trying
          ? { href: makerHref(own.id), label: words('own.backToMaker'), icon: 'pencil' }
          : { href: '/learn#your-levels', label: words('level.allLevels') },
        unproved,
        provedNow: trying && unproved ? best : null,
      }}
      recordable={trying && readsController(own)}
      goal={
        played.goal.trim()
          ? undefined
          : played.kind === 'guide'
            ? words('own.guideGoal')
            : goalSentence(played, locale)
      }
      note={
        trying && own.kind === 'guide' ? (
          <div className="notice notice-ok learn-try-note" data-testid="learn-try-note">
            <p>
              <strong>{words('own.try.guideTitle')}</strong> {words('own.try.guideText')}
            </p>
          </div>
        ) : trying ? (
          <div className="notice notice-ok learn-try-note" data-testid="learn-try-note">
            <p>
              <strong>{words('own.try.title')}</strong> {words('own.try.text')}
              {level.trials && words('own.try.versions')}
              {level.prediction && words('own.try.choose')}
              {readsController(own) &&
                (own.controller ? (
                  words('own.try.driven')
                ) : (
                  <>
                    {' '}
                    <Say
                      k="own.try.record"
                      slots={{
                        button: (
                          <>
                            <Icon name="controller" /> {words('tape.record')}
                          </>
                        ),
                      }}
                    />
                  </>
                ))}
            </p>
            <p data-testid="learn-try-proof">
              {best !== null
                ? words('own.try.solved', { blocks: blocksWords(best) })
                : words('own.try.notSolved')}
            </p>
            {saved && <p role="status">{savedWords(saved)}</p>}
          </div>
        ) : unproved ? (
          <p className="field-hint" data-testid="learn-unproved">
            {words('own.unproved')}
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
                  {words('own.useStart')}
                </button>
                {ownTape && readsController(own) && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => void keepRecording(ownTape)}
                    data-testid="learn-use-recording"
                  >
                    {words('own.useTape')}
                  </button>
                )}
              </>
            )
          : undefined
      }
    />
  );
}
