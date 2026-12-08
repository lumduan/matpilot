'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CodeView } from '@/components/blocks/CodeView';
import { PythonEditPane } from '@/components/blocks/PythonEditPane';
import { MatRun3d } from '@/components/mats/MatRun3d';
import { RunTimeline } from './RunTimeline';
import type { CameraView, Measured } from '@/lib/ldraw/view3d';
import { Icon, type IconName } from '@/components/Icon';
import { StudioBrand } from '@/components/StudioNav';
import { useSendFromLearn } from '@/hooks/useIncomingBlocks';
import { useCourseRobot, useLearnProgress, useLevelRun, useMatDownload } from '@/hooks/useLearn';
import { useLevelEditor } from '@/hooks/useLevelEditor';
import { usePythonEditing } from '@/hooks/usePythonEditing';
import {
  levelTrials,
  partnerProgressId,
  startWorkspace,
  type Level,
  type Trial,
} from '@/lib/learn/level';
import { levelProgress, withPass, withProgram } from '@/lib/learn/progress';
import { programWorkspace, type WorkspaceState } from '@/lib/learn/program';
import { teamGenerate, type TeamRobot } from '@/lib/learn/team';
import { MAIN_TAB_NAME } from '@/lib/blocks/program-file';
import { driveStyleOf } from '@/lib/controller/preview';
import type { ControllerTape } from '@/lib/controller/tape';
import { scoreWords, timeWords } from '@/lib/learn/check';
import { matSheet } from '@/lib/learn/mat-sheet';
import { zoneAt } from '@/lib/learn/scene';
import { fromLearnData } from '@/lib/learn/to-blocks';
import { Stars } from './Stars';
import { RecordPanel } from './RecordPanel';
import { TapeView } from './TapeView';

const KIND_WORDS: Record<Level['kind'], string> = {
  build: 'Build it',
  fix: 'Fix the bug',
  predict: 'Predict',
  challenge: 'Challenge',
  guide: 'With the real robot',
};

/**
 * What the ruler says under the mat. Its length and way are written on the mat, at the line's end;
 * here they are in words, with the names of the places its ends snapped to.
 */
function measureWords(measured: Measured | null): string {
  if (!measured) {
    return 'Tap a place on the mat, then another: the ruler measures between them. A tap near the robot’s middle or a zone’s middle snaps to it.';
  }
  if (!measured.to || measured.mm === null) {
    return measured.from.label
      ? `From ${measured.from.label}: now tap where to measure to.`
      : 'Now tap where to measure to.';
  }
  const names = [
    measured.from.label && `from ${measured.from.label}`,
    measured.to.label && `to ${measured.to.label}`,
  ].filter(Boolean);
  const line = `${measured.mm} mm${names.length > 0 ? ` ${names.join(' ')}` : ''}, at ${measured.angleDeg}° on the mat.`;
  if (measured.turnDeg === null) return line;
  const turn = measured.turnDeg;
  const face =
    Math.abs(turn) < 1
      ? 'It is straight ahead of the robot.'
      : `To face it, the robot turns ${turn > 0 ? 'left' : 'right'} ${Math.abs(turn)}°.`;
  return `${line} ${face}`;
}

/** Replay speeds: slow to see a turn or a grab closely, fast to get to the end. */
const SPEEDS: readonly (readonly [number, string])[] = [
  [0.5, '½×'],
  [1, '1×'],
  [2, '2×'],
];

const CAMERAS: readonly (readonly [CameraView, string])[] = [
  ['whole', 'Whole mat'],
  ['above', 'From above'],
  ['follow', 'Follow the robot'],
];

/** A link of a level's page: where it goes, its words, and a picture before them if any. */
export interface PlaceLink {
  readonly href: string;
  readonly label: string;
  readonly icon?: IconName;
}

/** A place link's words, after its picture. */
function PlaceLabel({ link }: { link: PlaceLink }) {
  return link.icon ? (
    <>
      <Icon name={link.icon} /> {link.label}
    </>
  ) : (
    link.label
  );
}

/** Where a level sits: the course's unit and number, or a made level's maker (ADR 0023). */
export interface LevelPlace {
  /** The line above the title: "Unit 1 · First moves", or "Your level · Made by …". */
  readonly line: string;
  /** The level's number in the course, "1-4"; `null` for a made level. */
  readonly number: string | null;
  /** Where to go after a pass. */
  readonly next: PlaceLink;
  /** The top bar's link back. */
  readonly back: PlaceLink;
  /** A made level its maker has not solved yet: every pass earns three stars. */
  readonly unproved?: boolean;
}

/**
 * A Learn level (ADR 0022): what to do, the blocks, the robot on its mat in 3D, and the result.
 * The course's levels and made levels (ADR 0023) are played here alike.
 */
export function LevelPlayer({
  level,
  place,
  note,
  onPassed,
  actions,
  footer,
  recordable = false,
}: {
  level: Level;
  place: LevelPlace;
  /** Shown above the story: Try it's note for a made level's maker. */
  note?: ReactNode;
  /** A run passed, with this program, in this many blocks. */
  /** A run passed, with this program, in this many blocks, driven by this recording (or none). */
  onPassed?: (program: WorkspaceState, blocks: number, tape: ControllerTape | null) => void;
  /**
   * More buttons beside Run, given the program as it is now, and the drive recorded here (Record
   * my own drive), if any.
   */
  actions?: (program: WorkspaceState | null, ownTape: ControllerTape | null) => ReactNode;
  /**
   * A drive can be recorded here though the level has no recording yet: its maker trying a made
   * level that reads the controller (ADR 0023 D14).
   */
  recordable?: boolean;
  /** At the end of what to do: a course level's "make your own version". */
  footer?: ReactNode;
}) {
  // Most levels use the claw robot; unit 12's has the parking sensor too.
  const course = useCourseRobot(level.robot ?? 'claw');
  const robot = course.status === 'ready' ? course.robot : null;
  const { progress, loaded, update } = useLearnProgress();
  const mine = levelProgress(progress, level.id);
  const host = useRef<HTMLDivElement>(null);
  // A level with two robots (ADR 0026): whose program the editor shows, robot A's or robot B's.
  // Each robot's program is kept in the progress, robot B's under its own id.
  const [which, setWhich] = useState<TeamRobot>('A');
  const whichRef = useRef<TeamRobot>('A');
  const partner = level.partner ?? null;
  const partnerStart = useMemo(
    () =>
      partner
        ? programWorkspace(partner.program, level.defines ?? [], level.variables ?? [])
        : null,
    [partner, level.defines, level.variables],
  );
  const programOf = (who: TeamRobot): WorkspaceState =>
    who === 'A'
      ? (levelProgress(progress, level.id).program ?? startWorkspace(level))
      : (levelProgress(progress, partnerProgressId(level.id)).program ?? partnerStart!);
  const generate = useMemo(() => (partner ? teamGenerate(which) : undefined), [partner, which]);
  // A guide level has no blocks, so no editor.
  const editor = useLevelEditor(
    host,
    level,
    loaded && level.kind !== 'guide' ? robot : null,
    mine.program,
    (program) =>
      update((was) =>
        withProgram(
          was,
          whichRef.current === 'B' ? partnerProgressId(level.id) : level.id,
          program,
        ),
      ),
    generate,
  );
  // The Python can be edited, into this level's blocks only (ADR 0022, 2026-12-08).
  const pythonEditing = usePythonEditing(editor);
  const editing = pythonEditing.active;
  const switchTo = (who: TeamRobot) => {
    if (who === whichRef.current || !partner) return;
    whichRef.current = who;
    setWhich(who);
    editor.dismissChange();
    editor.show(programOf(who));
  };
  const run = useLevelRun(level, course);
  const [hints, setHints] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** Where the 3D view looks from. */
  const [camera, setCamera] = useState<CameraView>('whole');
  const [showPython, setShowPython] = useState(false);
  /** A recording of the child's own drive (unit 8), in place of the driver's. */
  const [ownTape, setOwnTape] = useState<ControllerTape | null>(null);
  const resetRun = run.reset;
  const recorded = useCallback(
    (tape: ControllerTape) => {
      setOwnTape(tape);
      resetRun();
    },
    [resetRun],
  );
  const forget = useCallback(() => {
    setOwnTape(null);
    resetRun();
  }, [resetRun]);
  const router = useRouter();
  const sendToBlocks = useSendFromLearn();
  const [handOver, setHandOver] = useState<string | null>(null);
  /** The program as it is now, to the Blocks page, which connects to the real robot. */
  const toRealRobot = () => {
    const program = editor.program;
    if (!robot || !program || !editor.state) return;
    const python = program.files.map(({ name, code }) => ({ name, code }));
    const data = fromLearnData(level, editor.state, robot, python, new Date().toISOString());
    if (sendToBlocks(data)) router.push('/blocks');
    else
      setHandOver('This browser does not let the page keep it. Allow site data, then try again.');
  };
  /** The ruler: on or off, and what it measured. */
  const [ruler, setRuler] = useState(false);
  const [measured, setMeasured] = useState<Measured | null>(null);
  /** A guide level's steps ticked off (unit 0). */
  const [ticked, setTicked] = useState<ReadonlySet<number>>(new Set());
  const guide = level.kind === 'guide' ? (level.steps ?? []) : null;
  const guideDone = guide !== null && guide.length > 0 && ticked.size === guide.length;

  /** The recording the last run was driven by, for `onPassed`. */
  const ranTape = useRef<ControllerTape | null>(null);
  /** The program the last run ran, for `onPassed`. */
  const ranWith = useRef<WorkspaceState | null>(null);
  const passedWith = useRef(onPassed);
  useEffect(() => {
    passedWith.current = onPassed;
  }, [onPassed]);

  const start = async () => {
    setProblem(null);
    const program = editor.program;
    if (!program || !editor.state) return;
    if (level.prediction && !choice) {
      setProblem('Choose where the robot will stop first.');
      return;
    }
    if (program.problems.length > 0) {
      setProblem(program.problems.map((each) => each.message).join(' '));
      return;
    }
    const state = editor.state;
    if (partner && robot) {
      // Both robots' programs, as each robot's hub would run them (ADR 0026).
      const { generateSaved } = await import('@/lib/blocks/headless');
      const states = {
        A: which === 'A' ? state : programOf('A'),
        B: which === 'B' ? state : programOf('B'),
      };
      const made = (who: TeamRobot) =>
        generateSaved(
          [{ name: MAIN_TAB_NAME, workspace: states[who] as object }],
          robot,
          teamGenerate(who),
        );
      const a = made('A');
      const b = made('B');
      const problems = [
        ...a.problems.map((each) => `Robot A: ${each.message}`),
        ...b.problems.map((each) => `Robot B: ${each.message}`),
      ];
      if (problems.length > 0) {
        setProblem(problems.join(' '));
        return;
      }
      ranWith.current = states.A;
      ranTape.current = null;
      await run.run(a.files, states.A, null, { files: b.files, program: states.B });
      return;
    }
    ranWith.current = state;
    ranTape.current = ownTape ?? level.controller ?? null;
    await run.run(program.files, state, ownTape);
  };

  const done = run.state.kind === 'done' ? run.state : null;
  const verdict = done?.verdict ?? null;
  const predicted = level.prediction ? choice === level.prediction.answer : true;
  const passed = Boolean(verdict?.passed && predicted);
  // A guide passes when every step is ticked.
  useEffect(() => {
    if (guideDone) update((was) => withPass(was, level.id, 3, 0));
  }, [guideDone, update, level.id]);
  // Record a pass when the run has played.
  useEffect(() => {
    if (run.finished && verdict && passed) {
      update((was) => withPass(was, level.id, verdict.stars, verdict.blocks));
      if (ranWith.current) {
        passedWith.current?.(ranWith.current, verdict.blocks, ranTape.current);
      }
    }
  }, [run.finished, verdict, passed, update, level.id]);
  const zoneLabel = (zone: string) =>
    level.scene.zones.find((each) => each.id === zone)?.label ?? zone;
  /** Where the robot really stopped, of a predict level's choices: from the run, not the answer. */
  const stoppedIn = (() => {
    const end = done?.runs[0]?.result.frames.at(-1)?.pose;
    if (!level.prediction || !end) return null;
    const choices = level.scene.zones.filter((zone) => level.prediction!.choices.includes(zone.id));
    return zoneAt({ ...level.scene, zones: choices }, end.xMm, end.yMm);
  })();

  return (
    <main className="learn-level" data-testid="learn-level" data-level={level.id}>
      <header className="studio-bar">
        <StudioBrand current="learn" heading={false} />
        <div className="studio-actions">
          <Link href={place.back.href} className="button button-small" data-testid="learn-map-link">
            <PlaceLabel link={place.back} />
          </Link>
        </div>
      </header>

      <div className={`learn-body${guide ? ' learn-body-guide' : ''}`}>
        <section className="learn-brief" aria-labelledby="learn-title">
          <p className="learn-unit">
            {place.line} · <span className="learn-kind">{KIND_WORDS[level.kind]}</span>
          </p>
          <h1 id="learn-title">
            {place.number && <span className="learn-number">{place.number}</span>} {level.title}
            {mine.passed && <Stars count={mine.stars} label="your best" />}
          </h1>
          {note}
          {level.story.trim() && <p className="learn-story">{level.story}</p>}
          <p className="learn-goal" data-testid="learn-goal">
            <strong>Goal:</strong> {level.goal}
          </p>
          {!guide && <RealMat level={level} trial={run.trials[run.shownTrial] ?? null} />}
          {(level.controller || recordable) && (
            <RecordPanel
              picture={run.picture}
              widthMm={(run.trials[run.shownTrial] ?? run.trials[0]!).scene.widthMm}
              heightMm={(run.trials[run.shownTrial] ?? run.trials[0]!).scene.heightMm}
              start={level.start}
              style={driveStyleOf(editor.state)}
              own={ownTape !== null}
              onRecorded={recorded}
              onForget={forget}
            />
          )}
          {(ownTape ?? level.controller) && (
            <TapeView
              tape={(ownTape ?? level.controller)!}
              own={ownTape !== null}
              result={run.state.kind === 'done' ? run.shown : null}
              time={run.time}
            />
          )}

          {level.prediction && (
            <fieldset className="learn-predict" data-testid="learn-predict">
              <legend>{level.prediction.question}</legend>
              {level.prediction.choices.map((zone) => (
                <button
                  key={zone}
                  type="button"
                  className="button learn-choice"
                  aria-pressed={choice === zone}
                  onClick={() => setChoice(zone)}
                  data-testid={`learn-choice-${zone}`}
                >
                  {zoneLabel(zone)}
                </button>
              ))}
            </fieldset>
          )}

          {guide && (
            <ol className="learn-steps" data-testid="learn-steps">
              {guide.map((step, index) => (
                <li key={step.text}>
                  <label>
                    <input
                      type="checkbox"
                      checked={ticked.has(index)}
                      onChange={(event) =>
                        setTicked((was) => {
                          const next = new Set(was);
                          if (event.target.checked) next.add(index);
                          else next.delete(index);
                          return next;
                        })
                      }
                      data-testid={`learn-step-${index}`}
                    />
                    <span>{step.text}</span>
                  </label>
                  {step.link && (
                    <a
                      href={step.link.href}
                      className="learn-step-link"
                      {...(step.link.href.startsWith('http')
                        ? { target: '_blank', rel: 'noopener' }
                        : {})}
                    >
                      {step.link.label}
                    </a>
                  )}
                </li>
              ))}
            </ol>
          )}
          {guideDone && (
            <div
              className="learn-result learn-result-pass"
              data-testid="learn-result"
              data-result="pass"
              role="status"
            >
              <p className="learn-result-title">
                All done! <Stars count={3} label="this guide" />
              </p>
              <Link
                href={place.next.href}
                className="button button-primary"
                data-testid="learn-next"
              >
                <PlaceLabel link={place.next} />
              </Link>
            </div>
          )}

          <div className="learn-hints">
            {level.hints.slice(0, hints).map((hint, index) => (
              <p key={hint} className="learn-hint" data-testid="learn-hint">
                <strong>Hint {index + 1}:</strong> {hint}
              </p>
            ))}
            {hints < level.hints.length && (
              <button
                type="button"
                className="button button-small"
                onClick={() => setHints((count) => count + 1)}
                data-testid="learn-hint-button"
              >
                {hints === 0 ? 'Hint' : 'Another hint'} ({hints + 1} of {level.hints.length})
              </button>
            )}
          </div>

          {problem && (
            <p className="notice notice-warn" role="alert">
              {problem}
            </p>
          )}
          {run.state.kind === 'error' && (
            <p className="notice notice-error" role="alert">
              {run.state.message}
            </p>
          )}
          {verdict && run.finished && (
            <div
              className={`learn-result ${passed ? 'learn-result-pass' : 'learn-result-fail'}`}
              data-testid="learn-result"
              data-result={passed ? 'pass' : 'fail'}
              role="status"
            >
              {passed ? (
                <>
                  <p className="learn-result-title">
                    Passed! <Stars count={verdict.stars} label="this run" />
                  </p>
                  <p>
                    {verdict.blocks === 1 ? 'One block' : `${verdict.blocks} blocks`}
                    {place.unproved
                      ? '. Its maker has not solved this level yet, so every pass earns three stars.'
                      : verdict.stars === 3
                        ? ': as few as it can take.'
                        : `. It can be done in ${level.best}: can you find how?`}
                  </p>
                  {verdict.score && (
                    <p data-testid="learn-score">{scoreWords(verdict.score, run.trials.length)}</p>
                  )}
                  {timeWords(level, verdict) && (
                    <p data-testid="learn-time">{timeWords(level, verdict)}</p>
                  )}
                  <Link
                    href={place.next.href}
                    className="button button-primary"
                    data-testid="learn-next"
                  >
                    <PlaceLabel link={place.next} />
                  </Link>
                </>
              ) : (
                <>
                  <p className="learn-result-title">Not yet.</p>
                  {verdict.score && (
                    <p data-testid="learn-score">{scoreWords(verdict.score, run.trials.length)}</p>
                  )}
                  <ul>
                    {level.prediction && choice && choice !== level.prediction.answer && (
                      <li data-testid="learn-predict-wrong">
                        You chose {zoneLabel(choice)}:{' '}
                        {stoppedIn
                          ? `the robot stopped in ${stoppedIn.label}.`
                          : 'the robot stopped in none of the choices.'}
                      </li>
                    )}
                    {verdict.ended && <li>{verdict.ended}</li>}
                    {verdict.goals
                      .filter((goal) => !goal.ok)
                      .map((goal) => (
                        <li key={goal.message}>
                          {goal.message}
                          {goal.goal.points !== undefined &&
                            ` (${goal.goal.points} ${goal.goal.points === 1 ? 'point' : 'points'})`}
                        </li>
                      ))}
                    {verdict.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                  <p className="field-hint">Change the blocks and press Run again.</p>
                </>
              )}
            </div>
          )}
          {footer}
        </section>

        <section className="learn-stage" aria-label="The robot on the mat">
          {run.trials.length > 1 && (
            <div className="learn-trials" role="group" aria-label="Versions of the mat">
              {run.trials.map((trial, index) => {
                const verdict = run.state.kind === 'done' ? run.state.runs[index]?.verdict : null;
                return (
                  <button
                    key={trial.label}
                    type="button"
                    className="button button-small"
                    aria-pressed={run.shownTrial === index}
                    onClick={() => run.showTrial(index)}
                    data-testid={`learn-trial-${index}`}
                  >
                    {trial.label}
                    {verdict ? (verdict.passed ? ' ✓' : ' ✗') : ''}
                  </button>
                );
              })}
            </div>
          )}
          {course.status === 'error' ? (
            <p className="notice notice-error" role="alert">
              {course.message}
            </p>
          ) : robot && run.shown ? (
            <MatRun3d
              result={run.shown}
              mat={run.mat}
              learn={run.view3d}
              cameraView={camera}
              onMeasure={ruler ? setMeasured : null}
              {...(partner ? { partners: run.partners } : {})}
              robot={robot}
              picture={run.picture}
              time={run.time}
            />
          ) : (
            <p className="learn-loading">Getting the robot ready…</p>
          )}
          {/* Each part of "at the same time", and the program with its "when" blocks (ADR 0025). */}
          {run.shown && <RunTimeline result={run.shown} time={run.time} />}
          <div className="learn-cameras" role="group" aria-label="Where the 3D view looks from">
            {CAMERAS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                className="button button-small"
                aria-pressed={camera === value}
                onClick={() => setCamera(value)}
                data-testid={`learn-camera-${value}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="button button-small learn-ruler-button"
              aria-pressed={ruler}
              onClick={() => {
                setRuler((on) => !on);
                setMeasured(null);
                // Measuring is easiest from above.
                if (!ruler) setCamera('above');
              }}
              data-testid="learn-ruler"
            >
              <Icon name="ruler" /> Measure
            </button>
          </div>
          {ruler && (
            <p className="learn-measure" data-testid="learn-measure" aria-live="polite">
              {measureWords(measured)}
            </p>
          )}
          <div className="learn-controls" hidden={guide !== null}>
            <button
              type="button"
              className="button button-primary learn-run"
              disabled={!robot || !editor.program || run.state.kind === 'running' || editing}
              title={editing ? 'Press Update blocks or Cancel first' : undefined}
              onClick={() => void start()}
              data-testid="learn-run"
            >
              {run.state.kind === 'running' ? (
                'Running…'
              ) : (
                <>
                  <Icon name="play" /> Run
                </>
              )}
            </button>
            {run.playing && (
              <button type="button" className="button" onClick={run.skip}>
                Skip to the end
              </button>
            )}
            {run.state.kind === 'done' && !run.playing && (
              <button type="button" className="button" onClick={run.replay}>
                Watch again
              </button>
            )}
            {run.state.kind === 'done' && (
              <div className="learn-speed" role="group" aria-label="How fast the run plays">
                {SPEEDS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className="button button-small"
                    aria-pressed={run.speed === value}
                    onClick={() => run.setSpeed(value)}
                    data-testid={`learn-speed-${value}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {/* The robot back where it starts, and the blocks as they are: before, only
                reloading the page did this (the maintainer, 2026-12-08). Always there, so it
                can be found before a run; it works once a run has moved the robot. */}
            <button
              type="button"
              className="button"
              disabled={run.state.kind !== 'done'}
              onClick={run.reset}
              title={
                run.state.kind === 'done'
                  ? 'Put the robot back where it starts. Your blocks stay as they are.'
                  : 'The robot is at the start. After a run, this puts it back here.'
              }
              data-testid="learn-robot-to-start"
            >
              <Icon name="restart" /> Robot to start
            </button>
            <button
              type="button"
              className="button"
              disabled={editing}
              onClick={() => {
                editor.dismissChange();
                if (partner && which === 'B') editor.show(partnerStart!);
                else editor.startOver();
                run.reset();
              }}
              title="Put the level’s own blocks back"
              data-testid="learn-start-over"
            >
              Start over
            </button>
            <button
              type="button"
              className="button"
              aria-pressed={showPython}
              onClick={() => setShowPython((was) => !was)}
              data-testid="learn-python"
            >
              <Icon name="python" /> Python
            </button>
            <button
              type="button"
              className="button"
              disabled={!robot || !editor.program || editing}
              onClick={toRealRobot}
              title="Open your program on the Blocks page, which connects to the hub"
              data-testid="learn-real-robot"
            >
              <Icon name="robot" /> On the real robot
            </button>
            {actions?.(editor.state, ownTape)}
          </div>
          {editor.change && (
            <div className="notice notice-ok learn-change" role="status" data-testid="learn-change">
              <span>{editor.change}</span>
              <button
                type="button"
                className="button button-small"
                onClick={editor.undoChange}
                data-testid="learn-change-undo"
              >
                Undo
              </button>
              <button type="button" className="button button-small" onClick={editor.dismissChange}>
                OK
              </button>
            </div>
          )}
          {handOver && (
            <p className="notice notice-error" role="alert">
              {handOver}
            </p>
          )}
        </section>

        <section
          className={`learn-blocks${showPython ? ' learn-blocks-python' : ''}${partner ? ' learn-blocks-team' : ''}`}
          aria-label="Your program"
          hidden={guide !== null}
        >
          {partner && (
            <div className="learn-team-switch" role="group" aria-label="Whose program">
              {(['A', 'B'] as const).map((who) => (
                <button
                  key={who}
                  type="button"
                  className={`button button-small learn-team-${who.toLowerCase()}`}
                  aria-pressed={which === who}
                  disabled={editing}
                  onClick={() => switchTo(who)}
                  data-testid={`learn-robot-${who}`}
                >
                  Robot {who}
                </button>
              ))}
              <span className="learn-team-note">
                Each robot has its own program: A the blue ring on the mat, B the orange.
              </span>
            </div>
          )}
          <div ref={host} className="learn-workspace" data-testid="learn-workspace" />
          {showPython && (
            <div className="learn-python" data-testid="learn-python-view">
              <div className="learn-python-head">
                <p className="field-hint">
                  {editing
                    ? 'Change the Python, then Update blocks.'
                    : partner
                      ? `The Python robot ${which}’s blocks make. Its hub runs this, just as it is.`
                      : 'The Python your blocks make. The real robot runs this, just as it is.'}
                </p>
                {editing ? (
                  <div className="button-row">
                    <button
                      type="button"
                      className="button button-small button-primary"
                      onClick={pythonEditing.update}
                      disabled={pythonEditing.updating}
                      data-testid="python-update"
                    >
                      {pythonEditing.updating ? 'Updating…' : 'Update blocks'}
                    </button>
                    <button
                      type="button"
                      className="button button-small"
                      onClick={pythonEditing.cancel}
                      disabled={pythonEditing.updating}
                      data-testid="python-cancel"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => {
                      editor.dismissChange();
                      pythonEditing.start();
                    }}
                    disabled={editor.status !== 'ready' || run.state.kind === 'running'}
                    title="Change the Python here, then turn it back into blocks"
                    data-testid="python-edit"
                  >
                    <Icon name="pencil" /> Edit
                  </button>
                )}
              </div>
              {editing ? (
                <PythonEditPane
                  host={pythonEditing.host}
                  problems={pythonEditing.problems}
                  checking={pythonEditing.checking}
                  lockedHint={pythonEditing.lockedHint}
                  onReveal={pythonEditing.reveal}
                  help={
                    <>
                      Change the Python in the white parts. It can become only this level’s blocks:
                      if it has a mistake, or needs a block this level does not give, it is marked
                      in red and the blocks stay as they are. <strong>Update blocks</strong> turns
                      it into blocks.
                    </>
                  }
                />
              ) : (
                <CodeView
                  code={editor.program?.code ?? ''}
                  errorLine={null}
                  label="The Python your blocks make"
                />
              )}
            </div>
          )}

          {editor.status === 'loading' && <p className="learn-loading">Loading the blocks…</p>}
          {editor.status === 'failed' && (
            <p className="notice notice-error" role="alert">
              The blocks could not be loaded. Reload the page to try again.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

/**
 * The level's mat for the real robot (ADR 0022): what to lay out and where, in millimetres from
 * the mat's bottom-left corner, and its picture to print at its real size. For the version of the
 * mat shown.
 */
function RealMat({ level, trial }: { level: Level; trial: Trial | null }) {
  const download = useMatDownload();
  const [failed, setFailed] = useState(false);
  const scene = trial?.scene ?? level.scene;
  const start = trial?.start ?? level.start;
  const sheet = matSheet(scene, start);
  const version = trial && levelTrials(level).length > 1 ? ` (${trial.label})` : '';
  return (
    <details className="learn-real-mat" data-testid="learn-real-mat">
      <summary>
        <Icon name="toolbox" /> Set it up for real{version}
      </summary>
      <p className="field-hint">
        In millimetres from the mat’s bottom-left corner: across to the right, then up.
      </p>
      <p>
        <strong>The mat:</strong> {sheet.mat}.
      </p>
      <ul>
        {sheet.items.map((item, index) => (
          <li key={index}>
            <strong>{item.what}:</strong> {item.looks}, {item.place}.
          </li>
        ))}
      </ul>
      <p>
        <strong>The robot:</strong> {sheet.robot}.
      </p>
      <button
        type="button"
        className="button button-small"
        onClick={async () =>
          setFailed(
            !(await download(
              scene,
              `matpilot-${level.id}${trial ? `-${trialSlug(trial)}` : ''}.png`,
            )),
          )
        }
        data-testid="learn-mat-download"
      >
        Download the mat picture
      </button>
      <p className="field-hint">
        It prints at its real size ({sheet.mat.split(',')[0]}) when printed at 100 %: a print shop
        can print it on one sheet, or print it in parts and tape them together.
      </p>
      {failed && (
        <p className="notice notice-error" role="alert">
          This browser could not make the picture.
        </p>
      )}
    </details>
  );
}

const trialSlug = (trial: Trial) =>
  trial.label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
