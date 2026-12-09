'use client';

import { memo, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { MotorSoundToggle } from '@/components/SoundMenu';
import type { MatRun, RunState } from '@/hooks/useMatRun';
import type { RunReview } from '@/lib/sim/review';
import type { Spread } from '@/lib/sim/spread';
import type { SimEnd } from '@/lib/sim/runner';
import { isNavLine, navTrace } from '@/lib/sim/nav-trace';
import { NavReport } from '@/components/NavReport';
import { TYPICAL_DRIFT, describeDrift, type DriftModel } from '@/lib/sim/drift';

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const round = (value: number) => Math.round(value);

function endMessage(end: SimEnd, timeMs: number, limitS: number): string {
  switch (end.reason) {
    case 'finished':
      return `The program ended after ${seconds(timeMs)}.`;
    case 'time':
      return `Stopped at the time limit, ${limitS} s.`;
    case 'unsupported':
      return `The program uses ${end.what}, which the mat cannot run yet. The run stops there, after ${seconds(timeMs)}.`;
    case 'error':
      return `Python stopped with an error${end.file ? ` in ${end.file}${end.line ? `, line ${end.line}` : ''}` : ''}: ${end.message}`;
    case 'busy':
      return 'The program kept the computer busy without waiting or moving (a loop with nothing in it?), so it was stopped.';
  }
}

function Checks({ review }: { review: RunReview }) {
  const items: { ok: boolean | 'note'; text: string }[] = [
    review.leftMatAt === null
      ? { ok: true, text: 'Stayed on the mat' }
      : { ok: false, text: `Left the mat at ${seconds(review.leftMatAt)}` },
    // The mat's walls stop the robot (ADR 0021): wanted when it squares up, or a sign it drove
    // too far.
    ...review.walls.map((each) => ({
      ok: 'note' as const,
      text: `Met the ${each.wall} wall at ${seconds(each.at)}: the wall stopped it`,
    })),
    ...review.happened.map((each) => ({
      ok: 'note' as const,
      text: `${each.text} at ${seconds(each.at)}`,
    })),
    ...review.objectsIn.map((each) => ({
      ok: true,
      text: `“${each.object}” ended inside “${each.target}”`,
    })),
    ...(review.heldAtEnd
      ? [
          {
            ok: false,
            text: 'The time ran out while something held the robot: its move waits until it can reach its distance, as on the hub',
          },
        ]
      : []),
    ...review.touched.map((each) => ({
      ok: false,
      text:
        each.kind === 'object'
          ? `Ran into “${each.name}” at ${seconds(each.at)} (on the mat it drives through)`
          : `Touched “${each.name}” at ${seconds(each.at)}`,
    })),
    ...(review.targets > 0
      ? [
          review.endedIn.length > 0
            ? {
                ok: true,
                text: `Ended inside ${review.endedIn.map((name) => `“${name}”`).join(', ')}`,
              }
            : { ok: false, text: 'Ended outside every target' },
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
 * Run a program on the mat (ADR 0016, step 7c): which program, Run, how it ended, what the run
 * shows, and what it printed. Playback is on the mat itself.
 */
export function MatRunPanel({ run }: { run: MatRun }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const state = run.state;
  return (
    <section className="mats-section" aria-label="Run a program" data-testid="run-panel">
      <h2 className="mats-heading">Run a program on the mat</h2>
      <label className="field">
        <span className="field-label">Program</span>
        <select
          className="field-input"
          value={run.source.kind}
          onChange={(event) => {
            if (event.target.value === 'blocks') run.setSource({ kind: 'blocks' });
          }}
          data-testid="run-source"
        >
          <option value="blocks">
            {run.handoff
              ? `On the Blocks page: ${run.handoff.name}`
              : 'On the Blocks page (none yet)'}
          </option>
          {run.source.kind === 'file' && <option value="file">File: {run.source.name}</option>}
        </select>
      </label>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        className="visually-hidden"
        tabIndex={-1}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          setFileError(await run.loadFile(await file.text(), file.name));
        }}
        data-testid="run-file-input"
      />
      <button type="button" className="link-button" onClick={() => fileInput.current?.click()}>
        Load a program file…
      </button>
      {fileError && <p className="notice notice-error">{fileError}</p>}
      <label className="field-check" data-testid="run-physics-field">
        <input
          type="checkbox"
          checked={run.physics}
          onChange={(event) => run.setPhysics(event.target.checked)}
          data-testid="run-physics"
        />
        <span>
          <strong>Physics</strong>: solid objects and stalls
        </span>
      </label>
      <label className="field-check" data-testid="run-drift-field">
        <input
          type="checkbox"
          checked={run.realRobot}
          onChange={(event) => run.setRealRobot(event.target.checked)}
          data-testid="run-drift"
        />
        <span>
          <strong>Drive like a real robot</strong>: a little off, as real ones are
        </span>
      </label>
      {run.realRobot && <DriftHint drift={run.robotDrift} />}
      <p className="field-hint" data-testid="run-hint">
        It runs the program’s own Python for at most {run.seconds} s, starting where the robot
        stands.{' '}
        {run.realRobot
          ? 'The robot drifts as a real one does, and never slips.'
          : 'The robot moves exactly as told, with no slipping.'}{' '}
        The mat’s walls stop it (unless the Mat tab says the mat has none), and it turns flat
        against a wall it pushes into.{' '}
        {run.physics ? (
          <>
            The solid objects you mark are solid too: it pushes the ones with a weight and stops at
            the fixed ones. Where something stops it, its wheels stop and its motors stall, as on
            the hub, so “run until it stalls” works, and a move that cannot reach its distance keeps
            the program waiting.
          </>
        ) : (
          <>It drives through the objects you mark, and nothing stalls.</>
        )}{' '}
        Its sensors read the mat: the colour sensor sees the picture under it (a guess at what the
        real one would see, so set numbers on the real mat), the distance sensor sees the mat’s
        edges and the solid objects you mark, and a touch sensor presses against them.
      </p>
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          disabled={Boolean(run.blocked) || state.kind === 'running'}
          onClick={() => void run.run()}
          data-testid="run-start"
        >
          {state.kind === 'running' ? (
            'Running…'
          ) : (
            <>
              <Icon name="play" /> Run on the mat
            </>
          )}
        </button>
        {state.kind === 'done' && (
          <button type="button" className="button" onClick={run.reset} data-testid="run-reset">
            Back to the start
          </button>
        )}
      </div>
      {run.blocked && (
        <p className="field-hint" data-testid="run-blocked">
          {run.blocked}
        </p>
      )}
      {state.kind === 'error' && (
        <p className="notice notice-error" role="alert" data-testid="run-error">
          {state.message}
        </p>
      )}
      {state.kind === 'done' && (
        <RunResult
          state={state}
          limitS={run.seconds}
          spread={run.spread}
          showSpread={run.showSpread}
          onShowSpread={run.setShowSpread}
        />
      )}
    </section>
  );
}

/**
 * How a run went, where it was started from outside this panel (the Path tab runs the drawn
 * path): the error, or the result and the way back to the start.
 */
export function RunSummary({ run }: { run: MatRun }) {
  const state = run.state;
  if (state.kind === 'error') {
    return (
      <p className="notice notice-error" role="alert" data-testid="run-error">
        {state.message}
      </p>
    );
  }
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
          Back to the start
        </button>
      </div>
      <RunResult
        state={state}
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
  if (run.state.kind !== 'done') return null;
  return (
    <div
      className="mat-playback"
      role="group"
      aria-label="Play back the run"
      data-testid="playback"
    >
      <button
        type="button"
        className="button button-small"
        onClick={run.playing ? run.pause : run.play}
        data-testid="playback-play"
      >
        {run.playing ? (
          <>
            <Icon name="pause" /> Pause
          </>
        ) : (
          <>
            <Icon name="play" /> Play
          </>
        )}
      </button>
      <button
        type="button"
        className="button button-small"
        aria-pressed={view3d}
        onClick={() => onView3d(!view3d)}
        title={view3d ? 'Back to the view from above' : 'Watch the run in 3D'}
        data-testid="playback-3d"
      >
        {view3d ? 'From above' : '3D'}
      </button>
      <input
        type="range"
        min={0}
        max={run.end}
        step={20}
        value={run.time}
        onChange={(event) => run.seek(Number(event.target.value))}
        aria-label="Time"
        data-testid="playback-time"
      />
      <span className="mat-playback-time" data-testid="playback-text">
        {seconds(run.time)} / {seconds(run.end)}
      </span>
      <select
        className="mat-playback-speed"
        value={run.speed}
        onChange={(event) => run.setSpeed(Number(event.target.value))}
        aria-label="Speed"
      >
        {[1, 2, 4, 8].map((speed) => (
          <option key={speed} value={speed}>
            {speed}×
          </option>
        ))}
      </select>
      <MotorSoundToggle className="button button-small" />
    </div>
  );
}

/** One drift figure, and whether it is the robot's own or the typical one. */
const driftFigure = (value: number | null, typical: number, unit: string) =>
  value === null ? `${typical}${unit} (typical, not measured)` : `${value}${unit}`;

/**
 * What "drive like a real robot" does (ADR 0027, step 17a; src/lib/sim/drift.ts): each Run is
 * another robot, drawn from the robot's drift with a new seed.
 */
function DriftHint({
  drift,
}: {
  drift: { readonly perMetreMm: number | null; readonly per90Deg: number | null } | null;
}) {
  return (
    <p className="field-hint" data-testid="run-drift-hint">
      Each Run is another robot, a little off as real ones are: by the robot’s drift,{' '}
      {driftFigure(drift?.perMetreMm ?? null, TYPICAL_DRIFT.perMetreMm, ' mm per metre')} and{' '}
      {driftFigure(drift?.per90Deg ?? null, TYPICAL_DRIFT.per90Deg, '° per 90° turn')}, with a new
      seed each Run. Its motors and the drive base report what its wheels turned, so they drift from
      where it really is; the hub’s gyro is typically within 1° per full turn. Measure the drift on
      the Robots page.
    </p>
  );
}

/** The robot a run that drove like a real robot was (src/lib/sim/drift.ts). */
function DriftRobot({ drift }: { drift: DriftModel }) {
  const from = [
    driftFigure(
      drift.measured.perMetre ? drift.perMetreMm : null,
      drift.perMetreMm,
      ' mm per metre',
    ),
    driftFigure(drift.measured.per90 ? drift.per90Deg : null, drift.per90Deg, '° per 90° turn'),
  ].join(' and ');
  return (
    <div className="field-hint" data-testid="run-drift-robot">
      <p>{`This Run’s robot (seed ${drift.seed}), drawn from ${from}:`}</p>
      <ul>
        {describeDrift(drift).map((text) => (
          <li key={text}>{text}</li>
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
  if (!spread) {
    return (
      <p className="field-hint" data-testid="run-spread">
        A real robot does not end exactly here. To see where it may end, give the robot its drift on
        the Robots page: <strong>Measure on the floor</strong> finds its drift per metre, and you
        can type its drift per 90° turn.
      </p>
    );
  }
  const times = (count: number) => `${count} ${count === 1 ? 'time' : 'times'} in ${spread.runs}`;
  const { perMetreMm, per90Deg } = spread.drift;
  return (
    <section className="run-spread" aria-label="How sure is it" data-testid="run-spread">
      <h3 className="run-spread-title">How sure is it?</h3>
      <label className="run-spread-show">
        <input
          type="checkbox"
          checked={show}
          onChange={(event) => onShow(event.target.checked)}
          data-testid="run-spread-show"
        />{' '}
        Show where the real robot may end ({spread.runs} pretend runs)
      </label>
      <ul data-testid="run-spread-facts">
        <li>
          9 in 10 end within <strong>{round(spread.radiusMm)} mm</strong> of this end, facing within{' '}
          <strong>±{round(spread.headingDeg)}°</strong>.
        </li>
        {spread.targets.map((target) => (
          <li key={`t-${target.name}`}>
            Ends inside “{target.name}” {times(target.count)}.
          </li>
        ))}
        {spread.touched
          .filter((each) => each.count > 0)
          .map((each) => (
            <li key={`a-${each.name}`}>
              Touches “{each.name}” {times(each.count)}.
            </li>
          ))}
        {spread.leftMat > 0 && <li>Goes off the mat {times(spread.leftMat)}.</li>}
      </ul>
      <p className="field-hint">
        Each pretend run is the robot with its drift: {perMetreMm ?? 0} mm per metre
        {perMetreMm === null ? ' (not measured, so exact)' : ''}, {per90Deg ?? 0}° per 90° turn
        {per90Deg === null ? ' (not measured, so exact)' : ''}. A program that follows a line or
        squares up on a wall corrects some of this, so the real spread can be smaller.
      </p>
    </section>
  );
}

/** How the run ended and what it showed: the same for the whole playback, so it is drawn once. */
const RunResult = memo(function RunResult({
  state,
  limitS,
  spread,
  showSpread,
  onShowSpread,
}: {
  state: Extract<RunState, { kind: 'done' }>;
  limitS: number;
  spread: Spread | null;
  showSpread: boolean;
  onShowSpread: (show: boolean) => void;
}) {
  // The navigator's lines (ADR 0027) are shown as its report, not among what the program printed.
  const trace = useMemo(() => navTrace(state.result.events), [state.result]);
  const shown = useMemo(
    () => state.result.events.filter((event) => !(event.kind === 'print' && isNavLine(event.text))),
    [state.result],
  );
  return (
    <div className="run-result" data-testid="run-result">
      <p
        className={
          state.result.end.reason === 'error' || state.result.end.reason === 'busy'
            ? 'notice notice-error'
            : 'notice notice-ok'
        }
        data-testid="run-end"
      >
        {endMessage(state.result.end, state.result.timeMs, limitS)}
      </p>
      <Checks review={state.review} />
      <p className="mats-size" data-testid="run-final">
        Ends at x {round(state.review.final.xMm)}, y {round(state.review.final.yMm)} mm, facing{' '}
        {round(state.review.final.headingDeg)}°
      </p>
      {state.result.drift && <DriftRobot drift={state.result.drift} />}
      {state.review.differences.length > 0 && (
        <div className="notice notice-warn" data-testid="run-differences">
          <ul>
            {state.review.differences.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      <SpreadReport spread={spread} show={showSpread} onShow={onShowSpread} />
      {trace && <NavReport trace={trace} frames={state.result.frames} testId="run-nav" />}
      {state.result.sensorsMissing.length > 0 && (
        <p className="notice notice-warn" data-testid="run-sensors">
          The program reads a {state.result.sensorsMissing.join(', a ')}, which the robot does not
          have. It read nothing there (no colour, nothing in range, no press). Add it on the Robots
          page, or change the port in the program.
        </p>
      )}
      {shown.length > 0 && (
        <details className="run-output" open>
          <summary>What the program printed and showed ({shown.length})</summary>
          <ol data-testid="run-output">
            {shown.slice(0, 300).map((event, index) => (
              <li key={index} data-kind={event.kind}>
                <span className="run-time">{seconds(event.t)}</span>{' '}
                {event.kind === 'print' ? event.text : `${event.kind}: ${event.text}`}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
});
