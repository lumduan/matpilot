'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { LanguageMenu } from '@/components/LanguageMenu';
import { StudioBrand } from '@/components/StudioNav';
import { useLearnProgress } from '@/hooks/useLearn';
import { useLevelTexts } from '@/hooks/useLevelTexts';
import { useWords } from '@/hooks/useLocale';
import { useBoxDrag, useRace, useWidth } from '@/hooks/useRace';
import { useLessMotion } from '@/hooks/useWatchToPass';
import type { WordKey, Words } from '@/lib/i18n/words';
import type { Level } from '@/lib/learn/level';
import { levelProgress, withPlayed } from '@/lib/learn/progress';
import {
  aiPlan,
  canEdit,
  inUnit,
  messageOf,
  resultOf,
  spareOf,
  type RaceState,
} from '@/lib/learn/race/flow';
import { jobOf, type JobId } from '@/lib/learn/race/jobs';
import { layoutOf, scaleFor, type ChartLayout } from '@/lib/learn/race/layout';
import { WAIT, type Place } from '@/lib/learn/race/plan';
import { placesFor, RACES, type RaceId } from '@/lib/learn/race/races';
import { decidingJobs, hasCriticalPath, type Outcome } from '@/lib/learn/race/run';
import { shownLevel } from '@/lib/learn/texts';
import { playEffect } from '@/lib/sound/player';
import { AskAboutRace } from './AskYourOwnAi';
import { KIND_WORDS, PlaceLabel, type LevelPlace } from './LevelPlayer';
import { BoxFace, RaceChart, RacePlace, RaceWaits, shownJob, type ChartHands } from './RaceChart';
import { PairStrip } from './PairStrip';
import { RacePicture } from './RacePicture';
import { Stars } from './Stars';

/** The box that shows how a box is moved, before the child has moved one (none is an answer). */
const DEMO: Readonly<Partial<Record<RaceId, ChartHands['demo']>>> = {
  eggs: { job: 'toast', how: 'beside' },
  bell: { job: 'look', how: 'beside' },
  bridge: { job: 'blueLeft', how: 'lift' },
  lift: { job: 'floor4', how: 'lift' },
  dinner: { job: 'eggOn', how: 'beside' },
};

/** What is drawn at a plan's side: the way round again, or the guests who press. */
function sideOf(outcome: Outcome): 'loop' | 'guests' | null {
  if (outcome.race === 'bell') return 'guests';
  return outcome.rounds > 1 || (outcome.race === 'lift' && outcome.act > 0) ? 'loop' : null;
}

/** A round of a plan that goes round and round, for the line over its chart while it runs. */
function roundWords(outcome: Outcome, time: number, words: Words): string {
  if (sideOf(outcome) !== 'loop' || outcome.race === 'lift') {
    const at = inUnit(outcome.race, Math.floor(time));
    return words(at.key, at.values);
  }
  return words('race.round', {
    n: Math.min(Math.ceil(outcome.rounds), Math.floor(time / outcome.round) + 1),
    of: Math.ceil(outcome.rounds),
  });
}

/**
 * A race (docs/adr/0040-race-levels.md): the child draws a plan with boxes, races it against a plan
 * written by AI, and makes one better than both. One main button, Undo, and boxes to drag.
 */
export function RacePlayer({
  level,
  place,
}: {
  readonly level: Level;
  readonly place: LevelPlace;
}) {
  const words = useWords();
  const shown = shownLevel(level, useLevelTexts());
  const { progress, loaded, update, pass } = useLearnProgress();
  const mineWas = levelProgress(progress, level.id);
  const race = level.race!;
  const rules = RACES[race];
  const { state, move, mine, theirs, time, skip } = useRace(race);
  const { stage, playing, plan, picked, act } = state;
  const lessMotion = useLessMotion();
  const helpId = useId();

  const two = stage !== 'plan';
  const edits = canEdit(state);
  const message = messageOf(state);
  const spare = spareOf(state);
  const ai = aiPlan(state);
  const mineRan = state.ran;
  const theirsRan = two && stage !== 'guess' && !state.newAct;

  const myChart = useRef<HTMLDivElement>(null);
  const aiChart = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const width = useWidth(myChart, 340);

  const places = useMemo(
    () => (picked ? placesFor(race, act, plan, picked) : []),
    [picked, race, act, plan],
  );
  const scale = useMemo(
    () => scaleFor(two ? [mine, theirs] : [mine], rules),
    [two, mine, theirs, rules],
  );
  const deciding = useMemo(
    () => (stage === 'done' ? decidingJobs(race, plan) : []),
    [stage, race, plan],
  );
  const layout = useMemo(
    () =>
      layoutOf({
        plan,
        outcome: mine,
        scale,
        width,
        ai: false,
        side: sideOf(mine),
        picked,
        places,
        deciding,
        path: hasCriticalPath(race),
      }),
    [plan, mine, scale, width, picked, places, deciding, race],
  );

  /** The places a box may go to, as the chart numbers them; the last is out of the plan. */
  const placeAt = (n: number): Place | null =>
    layout.slots[n]?.place ?? (n === layout.slots.length ? { kind: 'out' } : null);
  /** The box that moved has the focus again, wherever it is now. */
  const focusOn = useRef<JobId | null>(null);
  useEffect(() => {
    const job = focusOn.current;
    if (!job) return;
    focusOn.current = null;
    stageRef.current
      ?.querySelector<HTMLElement>(`.race-plan-me [data-job="${job}"]`)
      ?.focus({ preventScroll: true });
  });
  const put = (job: JobId, n: number | null) => {
    const where = n === null ? null : placeAt(n);
    focusOn.current = job;
    move(where ? { type: 'place', job, where } : { type: 'pick', job: null });
  };
  const { lifted, near, down, dragged } = useBoxDrag({
    root: stageRef,
    enabled: edits && rules.control === 'move',
    onLift: (job) => {
      if (picked !== job) move({ type: 'pick', job });
    },
    onDrop: put,
  });

  /** The arrow keys: through the places while a box is moved, else from box to box. */
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    const root = stageRef.current;
    if (!root) return;
    if (event.key === 'Escape' && picked) {
      put(picked, null);
      return;
    }
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!by || event.target instanceof HTMLInputElement) return;
    const all = [
      ...root.querySelectorAll<HTMLElement>(
        picked ? '.race-plan-me [data-place]' : '.race-plan-me [data-job]:not(:disabled)',
      ),
    ];
    if (all.length === 0) return;
    event.preventDefault();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length;
    all[next]!.focus();
  };

  const hands: ChartHands = {
    edits,
    asks: stage === 'late',
    picked,
    near,
    demo:
      stage === 'plan' && !playing && !mineRan && !picked && state.undo.length === 0
        ? (DEMO[race] ?? null)
        : null,
    press: (job) => {
      if (dragged()) return;
      if (stage === 'late') move({ type: 'late', job });
      else move({ type: 'pick', job });
    },
    down,
    put: (n) => {
      if (picked && !dragged()) put(picked, n);
    },
    keys,
    helpId,
  };

  // Carry on, on the map, goes on from the level last run (ADR 0031, D1).
  useEffect(() => {
    if (playing) update((was) => withPlayed(was, level.id));
  }, [playing, update, level.id]);
  // The best plan there is: a pass, whichever box the child then says can't be late.
  const best = stage === 'late' || stage === 'done';
  useEffect(() => {
    if (best) {
      pass(level.id, 3, 0);
      playEffect('success');
    }
  }, [best, pass, level.id]);
  const wrong = !playing && mineRan && message.tone === 'bad';
  useEffect(() => {
    if (wrong) playEffect('fail');
  }, [wrong]);

  // The thing pressed last may be gone or greyed now: the keyboard goes on from what is asked for.
  const goRef = useRef<HTMLButtonElement>(null);
  const before = useRef(`${stage} ${playing}`);
  useEffect(() => {
    const now = `${stage} ${playing}`;
    if (before.current === now) return;
    before.current = now;
    const at = document.activeElement;
    if (at && at !== document.body && !(at as HTMLButtonElement).disabled) return;
    const go = goRef.current && !goRef.current.disabled ? goRef.current : null;
    const asked =
      stage === 'guess' && !playing
        ? stageRef.current?.querySelector<HTMLElement>('.race-guess')
        : (go ??
          stageRef.current?.querySelector<HTMLElement>('.race-plan-me [data-job]:not(:disabled)'));
    asked?.focus({ preventScroll: true });
  }, [stage, playing]);

  // The two plans are looked at from their tops: when a run starts, and when the AI's comes in.
  const watched = playing || stage === 'guess';
  useEffect(() => {
    if (watched) {
      stageRef.current?.scrollIntoView({
        behavior: lessMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, [watched, stage, lessMotion]);

  const height = Math.max(layout.height, two ? scale(theirs.round) + 52 : 0);
  const { button } = message;
  const onButton = () => {
    if (button.act === 'run') move({ type: 'run' });
    if (button.act === 'skip') skip();
    if (button.act === 'leave' && picked) put(picked, null);
    if (button.act === 'meet') move({ type: 'meet' });
  };
  const at = stage === 'plan' ? 0 : stage === 'guess' ? 1 : 2;

  return (
    <main className="learn-level race" data-testid="learn-level" data-level={level.id}>
      <header className="studio-bar">
        <StudioBrand current="learn" heading={false} />
        <div className="studio-actions">
          <Link href={place.back.href} className="button button-small" data-testid="learn-map-link">
            <PlaceLabel link={place.back} />
          </Link>
        </div>
        <LanguageMenu />
      </header>

      <div className="race-body" data-stage={stage} data-playing={playing} data-act={act}>
        <div className="race-head">
          <p className="learn-unit">
            {place.line} · <span className="learn-kind">{words(KIND_WORDS[level.kind])}</span>
          </p>
          <h1 id="learn-title">
            {place.number && <span className="learn-number">{place.number}</span>} {shown.title}
            {loaded && mineWas.passed && <Stars count={mineWas.stars} label="best" />}
          </h1>
          <p className="race-goal" data-testid="learn-goal">
            <span className="race-pictures" role="img" aria-label={shown.goal}>
              {rules.goal.map((each, i) => (
                <GoalPart key={i} part={each} />
              ))}
            </span>
            <span>{words(rules.few)}</span>
          </p>
          <PairStrip level={level.id} />
        </div>
        <ol className="race-steps">
          {(
            [
              ['plan', 'race.step.plan'],
              ['ai', 'race.step.race'],
              ['star', 'race.step.better'],
            ] as const
          ).map(([picture, key], i) => (
            <li
              key={key}
              aria-current={i === at && stage !== 'done' ? 'step' : undefined}
              data-done={i < at || stage === 'done'}
            >
              <RacePicture name={picture} height={24} />
              {words(key)}
            </li>
          ))}
        </ol>

        <div
          ref={stageRef}
          className={`race-stage${two ? ' race-stage-two' : ''}${rules.control === 'choose' || race === 'bridge' ? ' race-stage-even' : ''}`}
        >
          <section className="race-plan race-plan-me" aria-label={words('race.chart.me')}>
            <PlanHead who="me" outcome={mine} time={time} playing={playing} ran={mineRan} />
            <RacePlace who="me" outcome={mine} time={time} live={playing || mineRan} />
            {mine.waits && <RaceWaits outcome={mine} known={mineRan && !playing} />}
            <div className="race-chart">
              <RaceChart
                who="me"
                plan={plan}
                outcome={mine}
                layout={layout}
                scale={scale}
                height={height}
                time={time}
                playing={playing}
                ran={mineRan}
                deciding={deciding}
                hands={hands}
                chart={myChart}
              />
              {stage === 'guess' && !playing && (
                <Guess who="me" onGuess={() => move({ type: 'guess', who: 'me' })} words={words} />
              )}
            </div>
            {spare && (
              <Spare
                state={state}
                job={spare.job}
                inside={spare.inside}
                calls={race !== 'dinner' || (mineRan && mine.cold > 1)}
                hands={hands}
                out={layout.slots.length}
                onWait={(seconds) => move({ type: 'wait', seconds })}
              />
            )}
          </section>
          <section className="race-plan race-plan-ai" aria-label={words('race.chart.ai')}>
            {two ? (
              <>
                <PlanHead who="ai" outcome={theirs} time={time} playing={playing} ran={theirsRan} />
                <RacePlace who="ai" outcome={theirs} time={time} live={playing || theirsRan} />
                {theirs.waits && <RaceWaits outcome={theirs} known={theirsRan && !playing} />}
                <div className="race-chart">
                  <AiChart
                    chart={aiChart}
                    plan={ai}
                    outcome={theirs}
                    scale={scale}
                    height={height}
                    time={time}
                    playing={playing}
                    ran={theirsRan}
                  />
                  {stage === 'guess' && !playing && (
                    <Guess
                      who="ai"
                      onGuess={() => move({ type: 'guess', who: 'ai' })}
                      words={words}
                    />
                  )}
                </div>
                {race === 'lift' && act > 0 && (
                  <div className="race-spare race-spare-still" aria-hidden="true">
                    <span
                      className="race-box race-box-still"
                      style={{ '--race-colour': jobOf('floor5').colour } as React.CSSProperties}
                    >
                      <BoxFace job={jobOf('floor5')} time={null} slim />
                    </span>
                    <RacePicture name="last" height={38} />
                  </div>
                )}
              </>
            ) : (
              <div className="race-lock" data-testid="race-lock">
                <RacePicture name="ai" height={56} />
                <RacePicture name="lock" height={28} />
                <span>{words('race.runYours')}</span>
              </div>
            )}
          </section>
        </div>
        <p id={helpId} hidden>
          {words('race.boxHelp')}
        </p>

        <div className="race-bar">
          <p
            className={`race-message race-message-${message.tone}`}
            role="status"
            data-testid="race-message"
          >
            <span className="race-pictures" aria-hidden="true">
              {message.pictures.map((each, i) => (
                <GoalPart key={i} part={each} />
              ))}
            </span>
            <span>{message.words.map((each) => words(each.key, each.values)).join(' · ')}</span>
          </p>
          <div className="race-buttons">
            <button
              type="button"
              className="button race-undo"
              aria-label={words('race.undo')}
              title={words('race.undo')}
              disabled={state.undo.length === 0 || !edits || picked !== null}
              onClick={() => move({ type: 'undo' })}
              data-testid="race-undo"
            >
              <RacePicture name="undo" height={24} />
            </button>
            {button.act === 'next' ? (
              <Link
                href={place.next.href}
                className="button race-go"
                aria-label={place.next.label}
                title={place.next.label}
                data-testid="learn-next"
              >
                <RacePicture name={button.picture} height={24} />
                {words(button.words)}
              </Link>
            ) : (
              <button
                ref={goRef}
                type="button"
                className="button race-go"
                disabled={button.off}
                onClick={onButton}
                data-testid="race-go"
                data-act={button.act}
              >
                <RacePicture name={button.picture} height={24} />
                {words(button.words)}
              </button>
            )}
          </div>
        </div>

        <InWords level={level} number={place.number} shown={shown} words={words} />
      </div>
      {lifted && (
        <div
          className="race-box race-ghost"
          style={
            {
              left: lifted.x,
              top: lifted.y,
              width: lifted.width,
              height: lifted.height,
              '--race-colour': shownJob(plan, lifted.job).colour,
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <BoxFace job={jobOf(lifted.job)} time={null} slim={lifted.width < 76} />
        </div>
      )}
    </main>
  );
}

/** A picture of a goal or a message: `|` is a line between two things, `=` an arrow, `x2` a number. */
function GoalPart({ part }: { readonly part: (typeof RACES)[RaceId]['goal'][number] }) {
  if (part === '|') return <i className="race-goal-line" />;
  if (part === '=') return <RacePicture name="next" height={20} />;
  if (/^x\d+$/.test(part)) return <b>×{part.slice(1)}</b>;
  return <RacePicture name={part as Parameters<typeof RacePicture>[0]['name']} height={34} />;
}

/** Whose plan it is, and how long it took. */
function PlanHead({
  who,
  outcome,
  time,
  playing,
  ran,
}: {
  readonly who: 'me' | 'ai';
  readonly outcome: Outcome;
  readonly time: number;
  readonly playing: boolean;
  readonly ran: boolean;
}) {
  const words = useWords();
  const result = resultOf(outcome);
  const over = ran || playing ? time >= outcome.end : false;
  const says = over
    ? // The lift's result is its two waits, below.
      outcome.race === 'lift'
      ? ''
      : words(result.key, result.values)
    : playing
      ? roundWords(outcome, time, words)
      : '';
  return (
    <header className="race-plan-head">
      <h2>
        <RacePicture name={who} height={28} />
        {words(who === 'me' ? 'race.me' : 'race.ai')}
      </h2>
      {who === 'ai' && (
        <span className="race-says" data-over={says !== ''}>
          {words(RACES[outcome.race].acts[outcome.act]!.says)}
        </span>
      )}
      <output data-testid={`race-result-${who}`}>{says}</output>
    </header>
  );
}

/** The AI's chart: its own width, and nothing to press. */
function AiChart({
  chart,
  ...props
}: Omit<Parameters<typeof RaceChart>[0], 'who' | 'layout' | 'deciding' | 'hands' | 'chart'> & {
  readonly chart: React.RefObject<HTMLDivElement | null>;
}) {
  const width = useWidth(chart, 300);
  const { plan, outcome, scale } = props;
  const layout: ChartLayout = useMemo(
    () =>
      layoutOf({
        plan,
        outcome,
        scale,
        width,
        ai: true,
        side: sideOf(outcome),
        picked: null,
        places: [],
        deciding: [],
        path: false,
      }),
    [plan, outcome, scale, width],
  );
  return <RaceChart {...props} who="ai" layout={layout} deciding={[]} hands={null} chart={chart} />;
}

/** Who wins? The whole chart is the answer's button. */
function Guess({
  who,
  onGuess,
  words,
}: {
  readonly who: 'me' | 'ai';
  readonly onGuess: () => void;
  readonly words: Words;
}) {
  return (
    <button
      type="button"
      className="race-guess"
      aria-label={words(who === 'me' ? 'race.mineWins' : 'race.aiWins')}
      onClick={onGuess}
      data-testid={`race-guess-${who}`}
    >
      <span>
        <RacePicture name="flag" height={28} />?
      </span>
    </button>
  );
}

/** The box beside the plan: race 6's wait, with how long it waits, and race 5's floor 5. */
function Spare({
  state,
  job,
  inside,
  calls,
  hands,
  out,
  onWait,
}: {
  readonly state: RaceState;
  readonly job: JobId;
  readonly inside: boolean;
  /** It is what the plan lacks now: race 5's floor, and race 6's wait once the egg got cold. */
  readonly calls: boolean;
  readonly hands: ChartHands;
  /** The number of the place "out of the plan". */
  readonly out: number;
  readonly onWait: (seconds: number) => void;
}) {
  const words = useWords();
  const { plan, picked } = state;
  const box = jobOf(job);
  const name = words(box.name, box.values);
  const slider = job === 'wait' && inside;
  const seconds = inUnit(state.race, plan.wait);
  return (
    <div className="race-spare" onKeyDown={hands.keys} data-testid="race-spare">
      {inside ? (
        <RacePicture name={box.picture} height={36} />
      ) : (
        <button
          type="button"
          className={`race-box race-box-moves${picked === job ? ' race-box-up' : ''}${calls && hands.edits && !picked ? ' race-box-calls' : ''}`}
          style={{ '--race-colour': box.colour } as React.CSSProperties}
          disabled={!hands.edits}
          aria-label={name}
          aria-pressed={picked === job}
          aria-describedby={hands.helpId}
          title={name}
          onClick={() => hands.press(job)}
          onPointerDown={(event) => hands.down(event, job)}
          onContextMenu={(event) => event.preventDefault()}
          data-job={job}
        >
          <BoxFace job={box} time={job === 'wait' ? String(plan.wait) : null} slim={false} />
        </button>
      )}
      {slider && (
        <>
          <input
            type="range"
            min={WAIT.min}
            max={WAIT.max}
            step={1}
            value={plan.wait}
            disabled={!hands.edits}
            aria-label={words('race.waitSlider')}
            aria-valuetext={words(seconds.key, seconds.values)}
            onChange={(event) => onWait(Number(event.target.value))}
            data-testid="race-wait"
          />
          <b>{words(seconds.key, seconds.values)}</b>
        </>
      )}
      {inside && picked === job && (
        <button
          type="button"
          className={`race-slot race-slot-area race-slot-out${hands.near === out ? ' race-slot-near' : ''}`}
          data-place={out}
          data-to="out"
          onClick={() => hands.put(out)}
        >
          {words('race.slot.out')}
        </button>
      )}
    </div>
  );
}

/** The level's story, goal and hints, for a reader: closed, under the race. */
function InWords({
  level,
  number,
  shown,
  words,
}: {
  readonly level: Level;
  readonly number: string | null;
  readonly shown: ReturnType<typeof shownLevel>;
  readonly words: Words;
}) {
  const [hints, setHints] = useState(0);
  const next: WordKey = hints === 0 ? 'level.hint' : 'level.anotherHint';
  return (
    <details className="race-words" data-testid="race-words">
      <summary>{words('race.inWords')}</summary>
      <p>{shown.story}</p>
      <p>
        <strong>{words('level.goal')}</strong> {shown.goal}
      </p>
      {shown.hints.slice(0, hints).map((hint, i) => (
        <p key={hint} className="learn-hint" data-testid="learn-hint">
          <strong>{words('level.hintN', { n: i + 1 })}</strong> {hint}
        </p>
      ))}
      <div className="race-words-ask">
        <button
          type="button"
          className="button button-small"
          disabled={hints >= shown.hints.length}
          onClick={() => setHints(hints + 1)}
          data-testid="learn-hint-button"
        >
          {words(next)}
        </button>
        <AskAboutRace level={level} number={number} />
      </div>
      <p className="race-beforehand">{words('race.beforehand')}</p>
    </details>
  );
}
