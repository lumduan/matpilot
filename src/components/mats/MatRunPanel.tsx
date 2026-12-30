'use client';

import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { memo, useMemo, useRef, useState, type ReactNode } from 'react';
import { HubFace, isPictureWords } from '@/components/HubFace';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { MotorSoundToggle } from '@/components/SoundMenu';
import { SwapLabel } from '@/components/SwapLabel';
import { WhyStopped } from '@/components/WhyStopped';
import { useWords } from '@/hooks/useLocale';
import type { MatRun, RunState } from '@/hooks/useMatRun';
import { useSaid } from '@/hooks/useSaid';
import { useStoppedBlock } from '@/hooks/useStoppedBlock';
import { whyStopped } from '@/lib/blocks/why-stopped';
import { sayPhrase, type Phrase } from '@/lib/i18n/phrase';
import type { Said } from '@/lib/learn/said';
import type { WordKey, Words } from '@/lib/i18n/words';
import type { RunReview } from '@/lib/sim/review';
import type { Spread } from '@/lib/sim/spread';
import { hubAt, isLastDisplay } from '@/lib/sim/hub-lights';
import type { SimEnd } from '@/lib/sim/runner';
import { isNavLine, navTrace } from '@/lib/sim/nav-trace';
import { NavReport } from '@/components/NavReport';
import { OutputCut } from '@/components/OutputCut';
import { TYPICAL_DRIFT, describeDrift, type DriftModel } from '@/lib/sim/drift';
import { PanelSwitch, PanelTool } from './panel-parts';
import { PANEL_COLOURS, PanelLines, PanelPicture } from './panel-pictures';

/** The run of a path from the Path tab, by the name the Run tab shows. */
export const PATH_RUN_NAME = 'Drawn path';

/** A time in seconds, one decimal, in the language shown. */
const secondsIn = (words: Words, ms: number) =>
  words('check.seconds', { n: (ms / 1000).toFixed(1) });
const round = (value: number) => Math.round(value);

/** What stopped a run: the page's own words, or the engine's as they are. */
const errorText = (words: Words, said: Phrase | string) =>
  typeof said === 'string' ? said : sayPhrase(words, said);

/** The mat's walls by name (src/lib/sim/engine.ts, WallName). */
const WALL_WORDS: Readonly<Record<string, WordKey>> = {
  bottom: 'matrun.wall.bottom',
  top: 'matrun.wall.top',
  left: 'matrun.wall.left',
  right: 'matrun.wall.right',
};

function endMessage(words: Words, end: SimEnd, timeMs: number, limitS: number): string {
  const seconds = (ms: number) => secondsIn(words, ms);
  switch (end.reason) {
    case 'finished':
      return words('matrun.end.finished', { time: seconds(timeMs) });
    case 'time':
      return words('matrun.end.time', { s: limitS });
    case 'unsupported':
      return words('matrun.end.unsupported', { what: end.what, time: seconds(timeMs) });
    case 'error':
      return words('matrun.end.error', {
        where: end.file
          ? end.line
            ? words('matrun.inFileLine', { file: end.file, line: end.line })
            : words('matrun.inFile', { file: end.file })
          : '',
        message: end.message,
      });
    case 'busy':
      return words('matrun.end.busy');
  }
}

/**
 * What the run did, each with its mark. A program tried from the Blocks page (`tried`) was not
 * written for the targets of the mat that was put out for it: ending outside them is told, and is
 * no mistake.
 */
function Checks({ review, tried }: { review: RunReview; tried: boolean }) {
  const words = useWords();
  const seconds = (ms: number) => secondsIn(words, ms);
  const items: { ok: boolean | 'note'; text: string }[] = [
    review.leftMatAt === null
      ? { ok: true, text: words('matrun.stayed') }
      : { ok: false, text: words('matrun.leftMat', { time: seconds(review.leftMatAt) }) },
    // The mat's walls stop the robot (ADR 0021): wanted when it squares up, or a sign it drove
    // too far.
    ...review.walls.map((each) => ({
      ok: 'note' as const,
      text: words('matrun.metWall', {
        wall: WALL_WORDS[each.wall] ? words(WALL_WORDS[each.wall]!) : each.wall,
        time: seconds(each.at),
      }),
    })),
    ...review.happened.map((each) => ({
      ok: 'note' as const,
      text: words('matrun.happened', { what: sayPhrase(words, each.said), time: seconds(each.at) }),
    })),
    ...review.objectsIn.map((each) => ({
      ok: true,
      text: words('matrun.objectIn', { object: each.object, target: each.target }),
    })),
    ...(review.heldAtEnd ? [{ ok: false, text: words('matrun.held') }] : []),
    ...review.touched.map((each) => ({
      ok: false,
      text:
        each.kind === 'object'
          ? words('matrun.ranInto', { name: each.name, time: seconds(each.at) })
          : words('matrun.touched', { name: each.name, time: seconds(each.at) }),
    })),
    ...(review.targets > 0
      ? [
          review.endedIn.length > 0
            ? {
                ok: true,
                text: words('matrun.endedIn', {
                  names: review.endedIn.map((name) => `“${name}”`).join(', '),
                }),
              }
            : { ok: tried ? ('note' as const) : false, text: words('matrun.endedOutside') },
        ]
      : []),
  ];
  return (
    <ul className="robot-checks" data-testid="run-checks">
      {items.map((item) => (
        <li key={item.text} data-ok={String(item.ok)}>
          <span className="robot-check-mark" aria-hidden="true">
            {item.ok === 'note' ? '•' : item.ok ? '✓' : '✗'}
          </span>
          <span>{item.text}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Run, and Stop beside it, for a run on the mat (ADR 0016, amendment of 2026-12-23): on the Run tab
 * and, for the drawn path, on the Path tab. Stop is always there, off while nothing is being worked
 * out, and works from the press of Run on: in a place of its own, the second press of a double
 * click on either never reaches the other. Neither changes size, so nothing moves under a pointer.
 */
export function RunButtons({
  running,
  disabled,
  className,
  label,
  onRun,
  onStop,
  runTestId,
  stopTestId,
}: {
  running: boolean;
  /** Run is off for another reason: nothing to run, or a run was stopped or ended just now. */
  disabled: boolean;
  /** Run's look, and Stop's size with it. */
  className: string;
  label: ReactNode;
  onRun: () => void;
  onStop: () => void;
  runTestId: string;
  stopTestId: string;
}) {
  const words = useWords();
  const small = className.includes('button-small');
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled || running}
        onClick={onRun}
        data-testid={runTestId}
      >
        <SwapLabel shown={running ? 1 : 0} labels={[label, words('level.running')]} />
      </button>
      <button
        type="button"
        className={`button ${small ? 'button-small ' : ''}${running ? 'button-stop' : ''}`.trim()}
        disabled={!running}
        onClick={onStop}
        title={running ? words('learn2d.stopTitle') : words('matrun.stopIdle')}
        data-testid={stopTestId}
      >
        <Icon name="stop" /> {words('blocks.stop')}
      </button>
    </>
  );
}

/** Stop was pressed. A drawn path has no loops of its own to look at, so it is not told of them. */
function Stopped({ run }: { run: MatRun }) {
  const words = useWords();
  const path = run.source.kind === 'file' && run.source.name === PATH_RUN_NAME;
  return (
    <p className="notice notice-warn run-stopped" role="status" data-testid="run-stopped">
      {path ? words('matrun.stoppedPath') : words('learn2d.stopped')}
    </p>
  );
}

/**
 * Run a program on the mat (ADR 0016, step 7c): which program, Run, how it ended, what the run
 * shows, and what it printed. Playback is on the mat itself.
 */
export function MatRunPanel({
  run,
  tried = false,
  robotCard,
}: {
  run: MatRun;
  /** The page was opened by Try on screen (ADR 0016, amendment proposed 2026-12-29). */
  tried?: boolean;
  /** To choose a robot here, while none stands on the mat. */
  robotCard: ReactNode;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<Said | null>(null);
  const state = run.state;
  const fileName =
    run.source.kind !== 'file'
      ? ''
      : run.source.name === PATH_RUN_NAME
        ? words('matrun.drawnPath')
        : run.source.name;
  return (
    <section
      className="mats-section panel-stack"
      aria-label={words('matrun.label')}
      data-testid="run-panel"
    >
      {robotCard}
      <h2 className="mats-heading">{words('matrun.program')}</h2>
      <div className="panel-card panel-card-program">
        <select
          value={run.source.kind}
          aria-label={words('matrun.program')}
          // One program: nothing to choose until a file is opened beside it.
          disabled={run.source.kind === 'blocks'}
          onChange={(event) => {
            if (event.target.value === 'blocks') run.setSource({ kind: 'blocks' });
          }}
          data-testid="run-source"
        >
          <option value="blocks">
            {run.handoff
              ? words('matrun.fromBlocks', { name: run.handoff.name })
              : words('matrun.fromBlocksNone')}
          </option>
          {run.source.kind === 'file' && (
            <option value="file">{words('matrun.file', { name: fileName })}</option>
          )}
        </select>
        <span className="panel-card-ring" />
        <PanelPicture name="blocks" colour={PANEL_COLOURS.blocks} />
        <span className="panel-words">
          <strong>
            {run.source.kind === 'file' ? fileName : (run.handoff?.name ?? words('matrun.none'))}
          </strong>
          <span className="panel-line">
            {run.source.kind !== 'file'
              ? words('matrun.blocksLine')
              : run.source.name === PATH_RUN_NAME
                ? words('mats.tab.path')
                : words('matrun.fileLine')}
          </span>
        </span>
        {run.source.kind === 'file' && (
          <span className="panel-card-mark">
            <PanelLines name="down" />
          </span>
        )}
        <PanelTool
          picture="file"
          label={words('matrun.loadFile')}
          onPress={() => fileInput.current?.click()}
          testId="run-file-open"
        />
      </div>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          setFileError(await run.loadFile(file));
        }}
        data-testid="run-file-input"
      />
      {fileError && (
        <p className="notice notice-error" role="alert" data-testid="run-file-error">
          {sayIt(fileError)}
        </p>
      )}
      <div>
        <PanelSwitch
          picture="bump"
          colour={PANEL_COLOURS.physics}
          title={words('matrun.physicsName')}
          line={words('matrun.physicsLine')}
          checked={run.physics}
          onChange={run.setPhysics}
          testId="run-physics"
        />
        <PanelSwitch
          picture="wobble"
          colour={PANEL_COLOURS.real}
          title={words('matrun.realName')}
          line={words('matrun.realLine')}
          checked={run.realRobot}
          onChange={run.setRealRobot}
          testId="run-drift"
        />
      </div>
      <div className="panel-go">
        <RunButtons
          running={state.kind === 'running'}
          disabled={Boolean(run.blocked) || run.settling}
          className="button panel-run"
          label={
            <>
              <Icon name="play" /> {words('matrun.run')}
            </>
          }
          onRun={() => void run.run()}
          onStop={run.stop}
          runTestId="run-start"
          stopTestId="run-stop"
        />
      </div>
      {state.kind === 'done' && (
        <button type="button" className="button" onClick={run.reset} data-testid="run-reset">
          {words('matrun.reset')}
        </button>
      )}
      {run.blocked && (
        <p className="field-hint" data-testid="run-blocked">
          {sayPhrase(words, run.blocked)}
        </p>
      )}
      {state.kind === 'stopped' && <Stopped run={run} />}
      {state.kind === 'error' && (
        <p className="notice notice-error" role="alert" data-testid="run-error">
          {errorText(words, state.said)}
        </p>
      )}
      {state.kind === 'done' && (
        <RunResult
          state={state}
          fromBlocks={run.source.kind === 'blocks'}
          tried={tried && run.source.kind === 'blocks'}
          limitS={run.seconds}
          spread={run.spread}
          showSpread={run.showSpread}
          onShowSpread={run.setShowSpread}
        />
      )}
      {/* Twenty lines of small print stood between the program and Run until 2026-12-28. */}
      <details className="run-how" data-testid="run-how">
        <summary>{words('matrun.how')}</summary>
        <ul className="field-hint" data-testid="run-hint">
          {[
            words('matrun.hint.time', { s: run.seconds }),
            run.realRobot ? words('matrun.hint.drifts') : words('matrun.hint.exact'),
            words('matrun.hint.walls'),
            run.physics ? words('matrun.hint.physics') : words('matrun.hint.noPhysics'),
            words('matrun.hint.sensors'),
          ].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {run.realRobot && <DriftHint drift={run.robotDrift} />}
      </details>
    </section>
  );
}

/**
 * How a run went, where it was started from outside this panel (the Path tab runs the drawn
 * path): the error, that it was stopped, or the result and the way back to the start.
 */
export function RunSummary({ run }: { run: MatRun }) {
  const words = useWords();
  const state = run.state;
  if (state.kind === 'error') {
    return (
      <p className="notice notice-error" role="alert" data-testid="run-error">
        {errorText(words, state.said)}
      </p>
    );
  }
  if (state.kind === 'stopped') return <Stopped run={run} />;
  if (state.kind !== 'done') return null;
  return (
    <>
      <div className="button-row">
        <button
          type="button"
          className="button button-small"
          onClick={run.reset}
          data-testid="run-reset"
        >
          {words('matrun.reset')}
        </button>
      </div>
      <RunResult
        state={state}
        fromBlocks={run.source.kind === 'blocks'}
        limitS={run.seconds}
        spread={run.spread}
        showSpread={run.showSpread}
        onShowSpread={run.setShowSpread}
      />
    </>
  );
}

/** Play, pause, the time, and the speed, over the mat while a run is shown. */
export function PlaybackBar({
  run,
  view3d,
  onView3d,
}: {
  run: MatRun;
  /** The run is shown in 3D (ADR 0020, step 13b). */
  view3d: boolean;
  onView3d: (on: boolean) => void;
}) {
  const words = useWords();
  if (run.state.kind !== 'done') return null;
  return (
    <div
      className="mat-playback"
      role="group"
      aria-label={words('matrun.playback')}
      data-testid="playback"
    >
      <button
        type="button"
        className={`button button-small ${tonedClass('play')}`}
        onClick={run.playing ? run.pause : run.play}
        data-testid="playback-play"
      >
        {run.playing ? (
          <>
            <ButtonPicture name="pause" />
            <span className="button-words">{words('level.pause')}</span>
          </>
        ) : (
          <>
            <ButtonPicture name="run" />
            <span className="button-words">{words('matrun.play')}</span>
          </>
        )}
      </button>
      {/* Two pictures to choose from (the maintainer's ask of 2026-12-30: a child may not know
          what "3D" is): the mat from above, and as it stands. */}
      <div className="playback-views" role="group" aria-label={words('matrun.views')}>
        <button
          type="button"
          className={`button button-small ${tonedClass('above')}`}
          aria-pressed={!view3d}
          onClick={() => onView3d(false)}
          title={words('matrun.view2dTitle')}
          data-testid="playback-above"
        >
          <ButtonPicture name="above" />
          <span className="button-words">{words('matrun.viewAbove')}</span>
        </button>
        <button
          type="button"
          className={`button button-small ${tonedClass('solid')}`}
          aria-pressed={view3d}
          onClick={() => onView3d(true)}
          title={words('matrun.view3dTitle')}
          data-testid="playback-3d"
        >
          <ButtonPicture name="solid" />
          <span className="button-words">3D</span>
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={run.end}
        step={20}
        value={run.time}
        onChange={(event) => run.seek(Number(event.target.value))}
        aria-label={words('matrun.time')}
        data-testid="playback-time"
      />
      <span className="mat-playback-time" data-testid="playback-text">
        {secondsIn(words, run.time)} / {secondsIn(words, run.end)}
      </span>
      <span className="playback-rabbit" aria-hidden="true">
        <Icon name="rabbit" />
      </span>
      <select
        className="mat-playback-speed"
        value={run.speed}
        onChange={(event) => run.setSpeed(Number(event.target.value))}
        aria-label={words('path.bar.speed')}
      >
        {[1, 2, 4, 8].map((speed) => (
          <option key={speed} value={speed}>
            {speed}×
          </option>
        ))}
      </select>
      <MotorSoundToggle className={`button button-small ${tonedClass('sound')}`} />
    </div>
  );
}

/** One drift figure, and whether it is the robot's own or the typical one. */
const driftFigure = (words: Words, value: number | null, typical: number, unit: WordKey) =>
  value === null
    ? words('matrun.typical', { figure: words(unit, { n: typical }) })
    : words(unit, { n: value });

/**
 * What "drive like a real robot" does (ADR 0027, step 17a; src/lib/sim/drift.ts): each Run is
 * another robot, drawn from the robot's drift with a new seed.
 */
function DriftHint({
  drift,
}: {
  drift: { readonly perMetreMm: number | null; readonly per90Deg: number | null } | null;
}) {
  const words = useWords();
  return (
    <p className="field-hint" data-testid="run-drift-hint">
      {words('matrun.driftHint', {
        metre: driftFigure(
          words,
          drift?.perMetreMm ?? null,
          TYPICAL_DRIFT.perMetreMm,
          'matrun.perMetre',
        ),
        turn: driftFigure(words, drift?.per90Deg ?? null, TYPICAL_DRIFT.per90Deg, 'matrun.per90'),
      })}
    </p>
  );
}

/** The robot a run that drove like a real robot was (src/lib/sim/drift.ts). */
function DriftRobot({ drift }: { drift: DriftModel }) {
  const words = useWords();
  const from = words('matrun.and', {
    a: driftFigure(
      words,
      drift.measured.perMetre ? drift.perMetreMm : null,
      drift.perMetreMm,
      'matrun.perMetre',
    ),
    b: driftFigure(
      words,
      drift.measured.per90 ? drift.per90Deg : null,
      drift.per90Deg,
      'matrun.per90',
    ),
  });
  return (
    <div className="field-hint" data-testid="run-drift-robot">
      <p>{words('matrun.driftRobot', { seed: drift.seed, from })}</p>
      <ul>
        {describeDrift(drift).map((each) => (
          <li key={each.key}>{sayPhrase(words, each)}</li>
        ))}
      </ul>
    </div>
  );
}

/** How sure is it: where the real robot may end, from its drift (src/lib/sim/spread.ts). */
function SpreadReport({
  spread,
  show,
  onShow,
}: {
  spread: Spread | null;
  show: boolean;
  onShow: (show: boolean) => void;
}) {
  const words = useWords();
  if (!spread) {
    return (
      <p className="field-hint" data-testid="run-spread">
        <Say
          k="matrun.noSpread"
          slots={{ button: <strong>{words('robots.help.floor')}</strong> }}
        />
      </p>
    );
  }
  const times = (count: number) =>
    words(count === 1 ? 'matrun.timeIn' : 'matrun.timesIn', { n: count, of: spread.runs });
  const { perMetreMm, per90Deg } = spread.drift;
  return (
    <section className="run-spread" aria-label={words('matrun.sureLabel')} data-testid="run-spread">
      <h3 className="run-spread-title">{words('matrun.sure')}</h3>
      <label className="run-spread-show">
        <input
          type="checkbox"
          checked={show}
          onChange={(event) => onShow(event.target.checked)}
          data-testid="run-spread-show"
        />{' '}
        {words('matrun.showSpread', { n: spread.runs })}
      </label>
      <ul data-testid="run-spread-facts">
        <li>
          <Say
            k="matrun.within"
            slots={{
              mm: <strong>{words('check.mm', { n: round(spread.radiusMm) })}</strong>,
              deg: <strong>±{round(spread.headingDeg)}°</strong>,
            }}
          />
        </li>
        {spread.targets.map((target) => (
          <li key={`t-${target.name}`}>
            {words('matrun.endsInside', { name: target.name, times: times(target.count) })}
          </li>
        ))}
        {spread.touched
          .filter((each) => each.count > 0)
          .map((each) => (
            <li key={`a-${each.name}`}>
              {words('matrun.touches', { name: each.name, times: times(each.count) })}
            </li>
          ))}
        {spread.leftMat > 0 && <li>{words('matrun.goesOff', { times: times(spread.leftMat) })}</li>}
      </ul>
      <p className="field-hint">
        {words('matrun.pretendDrift', {
          metre: perMetreMm ?? 0,
          m: perMetreMm === null ? words('matrun.exactDrift') : '',
          turn: per90Deg ?? 0,
          t: per90Deg === null ? words('matrun.exactDrift') : '',
        })}
      </p>
    </section>
  );
}

/** The most of what a run printed and showed that the panel lists: a page of many thousands is slow. */
const LISTED = 300;

/** How the run ended and what it showed: the same for the whole playback, so it is drawn once. */
const RunResult = memo(function RunResult({
  state,
  fromBlocks,
  tried = false,
  limitS,
  spread,
  showSpread,
  onShowSpread,
}: {
  state: Extract<RunState, { kind: 'done' }>;
  /** The program is the Blocks page's, where its blocks can be found. */
  fromBlocks: boolean;
  /** It was tried from there, by Try on screen. */
  tried?: boolean;
  limitS: number;
  spread: Spread | null;
  showSpread: boolean;
  onShowSpread: (show: boolean) => void;
}) {
  const words = useWords();
  const sayIt = useSaid();
  const { end, trace: errorLines } = state.result;
  // Why it stopped with an error, and at which block (src/lib/blocks/why-stopped.ts). The blocks
  // are not on this page: it is named as they read.
  const why = end.reason === 'error' ? whyStopped(end.message, errorLines ?? []) : null;
  const block = useStoppedBlock(state.stopped);
  const at = block && {
    label: block.tab ? words('why.hereTab', { tab: block.tab }) : words('why.here'),
    words: block.words,
  };
  // The navigator's lines (ADR 0027) are shown as its report, not among what the program printed.
  const trace = useMemo(() => navTrace(state.result.events), [state.result]);
  const shown = useMemo(
    () => state.result.events.filter((event) => !(event.kind === 'print' && isNavLine(event.text))),
    [state.result],
  );
  return (
    <div className="run-result" data-testid="run-result">
      {end.reason === 'error' && (why || at) ? (
        <WhyStopped
          kind={why?.kind ?? null}
          reason={why ? sayIt(why.reason) : endMessage(words, end, state.result.timeMs, limitS)}
          tryThis={why?.tryThis ?? null}
          at={at}
          hint={fromBlocks ? words('why.onBlocksPage') : undefined}
          message={end.message}
          file={end.file}
          line={end.line}
          testId="run-end"
        />
      ) : (
        <p
          className={
            end.reason === 'error' || end.reason === 'busy'
              ? 'notice notice-error'
              : 'notice notice-ok'
          }
          data-testid="run-end"
        >
          {endMessage(words, end, state.result.timeMs, limitS)}
        </p>
      )}
      <Checks review={state.review} tried={tried} />
      <p className="mats-size" data-testid="run-final">
        {words('matrun.final', {
          x: round(state.review.final.xMm),
          y: round(state.review.final.yMm),
          deg: round(state.review.final.headingDeg),
        })}
      </p>
      {state.result.drift && <DriftRobot drift={state.result.drift} />}
      {state.review.differences.length > 0 && (
        <div className="notice notice-warn" data-testid="run-differences">
          <ul>
            {state.review.differences.map((each) => (
              <li key={each.key}>{sayPhrase(words, each)}</li>
            ))}
          </ul>
        </div>
      )}
      <SpreadReport spread={spread} show={showSpread} onShow={onShowSpread} />
      {trace && <NavReport trace={trace} frames={state.result.frames} testId="run-nav" />}
      {state.result.sensorsMissing.length > 0 && (
        <p className="notice notice-warn" data-testid="run-sensors">
          {words('matrun.missing', {
            list: state.result.sensorsMissing
              .map((each) => sayPhrase(words, each))
              .join(words('matrun.missingJoin')),
          })}
        </p>
      )}
      <OutputCut results={[state.result]} />
      {shown.length > 0 && (
        <details className="run-output" open>
          <summary>{words('matrun.printed', { n: shown.length })}</summary>
          <ol data-testid="run-output">
            {shown.slice(0, LISTED).map((event, index) => (
              <li key={index} data-kind={event.kind}>
                <span className="run-time">{secondsIn(words, event.t)}</span>{' '}
                {event.kind === 'print' ? event.text : `${event.kind}: `}
                {state.result.hub && isLastDisplay(shown, index) ? (
                  <>
                    <HubFace
                      at={hubAt(state.result.hub, event.t, true)}
                      className="hub-face-line"
                      lightsOnly
                    />
                    {isPictureWords(event.text) ? (
                      <span className="visually-hidden">{event.text}</span>
                    ) : (
                      ` ${event.text}`
                    )}
                  </>
                ) : (
                  event.kind !== 'print' && event.text
                )}
              </li>
            ))}
          </ol>
          {shown.length > LISTED && (
            <p className="field-hint">{words('matrun.firstOnly', { n: LISTED })}</p>
          )}
        </details>
      )}
    </div>
  );
});
