'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ControllerTape } from '@/lib/controller/tape';
import { movingGeometry, type MovingGeometry, type RobotBox } from '@/lib/ldraw/moving';
import type { BoxTable } from '@/lib/ldraw/parts';
import {
  checkRun,
  checkTeamRun,
  combineRuns,
  visitZones,
  visitsOf,
  type TrialRun,
  type Verdict,
} from '@/lib/learn/check';
import {
  COURSE_MOVING,
  COURSE_ROBOTS,
  readCourseRobot,
  type CourseRobotKind,
} from '@/lib/learn/course-robot';
import { lastRunOf } from '@/lib/learn/last-run';
import { wordPlace } from '@/lib/learn/last-run-picture';
import { levelTrials, runLimitMs, type Level, type Trial } from '@/lib/learn/level';
import { isProved, withoutProof, type OwnLevel } from '@/lib/learn/own-level';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { readRobotPack, robotPackUrl } from '@/lib/learn/robot-pack';
import type { Said } from '@/lib/learn/said';
import { progressKey } from '@/lib/learn/learners';
import {
  NO_PROGRESS,
  mergeProgress,
  parseProgressFile,
  progressFileName,
  progressFileText,
  readProgress,
  withPass,
  type ParsedProgressFile,
  type Progress,
} from '@/lib/learn/progress';
import { levelMat, levelSimInput, teamSimInputs } from '@/lib/learn/run-input';
import { SCENE_RGB, scenePixels, type Scene } from '@/lib/learn/scene';
import { sceneCanvas, scenePicture } from '@/lib/learn/scene-picture';
import { withDensity } from '@/lib/learn/png-density';
import { hexColour, rulerSnaps, townProps } from '@/lib/learn/town-props';
import { solidsOfMat } from '@/lib/mats/mat';
import type { RobotProfile } from '@/lib/robots/profile';
import { footprint } from '@/lib/robots/shape';
import { runEachTrial } from '@/lib/learn/trial-runs';
import type { Phrase } from '@/lib/i18n/phrase-key';
import { navTrace } from '@/lib/sim/nav-trace';
import { SimStopped, runOnMat, runTeamOnMat, whyNoRun } from '@/lib/sim/run';
import type { SimFile, SimResult } from '@/lib/sim/runner';
import type { TeamResult } from '@/lib/sim/team';
import { playEffect } from '@/lib/sound/player';
import { keepText } from '@/lib/storage/keep';
import { useRunWait } from './useRunWait';
import { downloadBlob, downloadTextFile } from './downloadFile';
import { useLearners } from './useLearners';
import { passedTogether, type StartPrograms } from './usePair';
import { useLabelTexts, useMatNames } from './useLevelTexts';
import { loadBoxTable } from './useLdrawBoxes';
import { drawnModels } from './useModelView3d';

/**
 * The Learn course on the page (ADR 0022): the child's progress in this browser, the course robot
 * (the example claw robot, with its claw), and running a level's program on its mat.
 */

export function useLearnProgress() {
  // Each learner's own progress (ADR 0031, D4).
  const learners = useLearners();
  const learner = learners.current;
  const key = progressKey(learner.id);
  // The progress read, with whose it is: after a switch, until the new learner's is read, the
  // last one's is neither shown nor written under the new learner's key.
  const [held, setHeld] = useState<{ readonly key: string; readonly progress: Progress } | null>(
    null,
  );
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
    if (!learners.loaded) return;
    const read = () => {
      let progress = NO_PROGRESS;
      try {
        const saved = window.localStorage.getItem(key);
        progress = saved === null ? NO_PROGRESS : readProgress(JSON.parse(saved));
      } catch {
        progress = NO_PROGRESS;
      }
      setHeld({ key, progress });
    };
    read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) read();
    };
    // A page the browser put aside whole and brings back with Back: stars kept meanwhile, from a link
    // for one, would be written over. Chrome tells it of them then; not every browser may.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) read();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onShow);
    };
  }, [key, learners.loaded]);
  const loaded = held !== null && held.key === key;
  const progress = loaded ? held.progress : NO_PROGRESS;
  const update = useCallback((change: (progress: Progress) => Progress) => {
    setHeld((was) => {
      if (was === null || was.key !== keyRef.current) return was;
      const next = change(was.progress);
      if (next === was.progress) return was;
      // When the browser will not keep it, the page's notice says so (src/lib/storage/keep.ts);
      // the level still works.
      keepText(was.key, JSON.stringify(next), 'progress');
      return { key: was.key, progress: next };
    });
  }, []);
  /**
   * A level passed: by this learner, and by the friend at the same computer (ADR 0060), who gets
   * the programs too. `starts`: what these start as; a guide and a race have none.
   */
  const pass = useCallback(
    (level: string, stars: number, blocks: number, starts: StartPrograms = {}) => {
      update((was) => withPass(was, level, stars, blocks));
      passedTogether({ level, stars, blocks }, starts);
    },
    [update],
  );
  /** Saves the progress as a file, through the browser's download, named for the learner. */
  const saveFile = useCallback(() => {
    downloadTextFile(
      progressFileName(learner.name),
      progressFileText(progress, new Date().toISOString(), learner.name),
    );
  }, [progress, learner.name]);
  /** Adds a progress file's levels to this learner's, keeping the best of both. */
  const loadFile = useCallback(
    (text: string): ParsedProgressFile => {
      const parsed = parseProgressFile(text);
      if (parsed.ok) update((was) => mergeProgress(was, parsed.progress));
      return parsed;
    },
    [update],
  );
  return { progress, loaded, update, pass, saveFile, loadFile, learner };
}

export type CourseRobotState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly robot: RobotProfile;
      readonly table: BoxTable;
      readonly parts: { readonly moving: MovingGeometry[]; readonly body: RobotBox[] };
    }
  /** What went wrong, as the browser says it: the page puts it in a sentence of its own. */
  | { readonly status: 'error'; readonly message: string };

type ReadyRobot = Extract<CourseRobotState, { status: 'ready' }>;

/** The course robots, loading or loaded; one forgotten when it failed, so a later page tries again. */
const robotLoads = new Map<CourseRobotKind, Promise<ReadyRobot>>();

/** A course robot read from its model's text, with the sizes of (at least) its parts. */
function readyRobot(text: string, table: BoxTable, kind: CourseRobotKind, packed?: string) {
  const read = readCourseRobot(text, table, kind);
  if (!read) throw new Error('The robot’s model could not be read.');
  const geometry = movingGeometry(read.model, read.found.frame, table, COURSE_MOVING);
  if (packed && read.robot.model) {
    const { frame, turning } = read.found;
    drawnModels.set(read.robot.model, { packed, frame, turning });
  }
  const ready: ReadyRobot = {
    status: 'ready',
    robot: read.robot,
    table,
    parts: { moving: geometry.parts, body: geometry.body },
  };
  return ready;
}

/** A course robot from its one file (src/lib/learn/robot-pack.ts), its 3D drawing with it. */
async function robotFromPack(kind: CourseRobotKind): Promise<ReadyRobot> {
  const response = await fetch(robotPackUrl(kind));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const pack = readRobotPack(await response.json(), kind);
  if (!pack) throw new Error('not this robot’s pack');
  return readyRobot(pack.text, pack.table, kind, pack.packed);
}

/** A course robot from its model's own file and every part's size; its 3D view then packs it. */
async function robotFromModelFile(kind: CourseRobotKind): Promise<ReadyRobot> {
  const [table, text] = await Promise.all([
    loadBoxTable(),
    fetch(COURSE_ROBOTS[kind].url).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    }),
  ]);
  return readyRobot(text, table, kind);
}

/**
 * A course robot (the claw robot, unit 12's with the parking sensor, or project 2's), loaded once
 * for every page: from its one file, or file by file when that one does not load.
 */
export function loadCourseRobot(kind: CourseRobotKind = 'claw'): Promise<ReadyRobot> {
  const known = robotLoads.get(kind);
  if (known) return known;
  const load = robotFromPack(kind).catch(() => robotFromModelFile(kind));
  robotLoads.set(kind, load);
  load.catch(() => {
    robotLoads.delete(kind);
  });
  return load;
}

/**
 * A course robot, from its model and the LEGO parts' sizes, loaded once. While another kind is
 * loading (the next level uses the other robot), it says loading, never the last one.
 */
export function useCourseRobot(kind: CourseRobotKind = 'claw'): CourseRobotState {
  const [loaded, setLoaded] = useState<{
    readonly kind: CourseRobotKind;
    readonly state: CourseRobotState;
  } | null>(null);
  useEffect(() => {
    let live = true;
    loadCourseRobot(kind).then(
      (ready) => {
        if (live) setLoaded({ kind, state: ready });
      },
      (error: unknown) => {
        if (live) {
          setLoaded({
            kind,
            state: {
              status: 'error',
              message: error instanceof Error ? error.message : String(error),
            },
          });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [kind]);
  return loaded?.kind === kind ? loaded.state : { status: 'loading' };
}

/** A loaded level's proof, checked: the level as it is kept, and what the check showed. */
export interface CheckedProof {
  readonly level: OwnLevel;
  /**
   * Words for the Load dialog's notice, to say in the language shown (ADR 0029 step 2d), or
   * `null` when the file claimed no proof.
   */
  readonly note: Said | null;
  /** The file's proof was dropped: it did not pass, or could not be run here. */
  readonly dropped: boolean;
}

const UNRUN: Said = { key: 'own.proof.unrun' };

/**
 * A loaded level's proof, checked (ADR 0023 D11): its maker's solution run here on every version
 * of its mat. The level comes back as it was when the solution passed, and without its proof when
 * it did not or could not be run, with words for the Load dialog's notice.
 */
export async function checkLoadedProof(level: OwnLevel): Promise<CheckedProof> {
  if (!isProved(level)) return { level, note: null, dropped: false };
  try {
    const [{ robot, parts }, { checkProof }] = await Promise.all([
      loadCourseRobot(),
      import('@/lib/learn/own-proof'),
    ]);
    const check = await checkProof(level, { robot, parts, run: (input) => runOnMat(input) });
    switch (check.kind) {
      case 'held':
        return {
          level,
          note: {
            key: 'own.proof.held',
            values: {
              blocks:
                check.blocks === 1
                  ? { said: { key: 'own.oneBlock' } }
                  : { said: { key: 'own.blocks', values: { n: check.blocks } } },
            },
          },
          dropped: false,
        };
      case 'failed':
        return {
          level: withoutProof(level),
          note: {
            key: 'own.proof.failed',
            values: { why: check.whySaid ? { said: check.whySaid } : check.why },
          },
          dropped: true,
        };
      case 'unrun':
        return { level: withoutProof(level), note: UNRUN, dropped: true };
      case 'none':
        return { level, note: null, dropped: false };
    }
  } catch {
    return { level: withoutProof(level), note: UNRUN, dropped: true };
  }
}

export type LevelRunState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | {
      readonly kind: 'done';
      /**
       * One run on each version of the mat (./learn/level.ts levelTrials), up to the first that
       * kept the computer busy (src/lib/learn/trial-runs.ts).
       */
      readonly runs: readonly TrialRun[];
      readonly verdict: Verdict;
      /** The run before this one, on each version of the mat it came to; none on a first run. */
      readonly before: readonly TrialRun[];
    }
  /** The child pressed Stop while the run was being worked out (review item U8, 2026-12-14). */
  | { readonly kind: 'stopped' }
  | { readonly kind: 'error'; readonly said: Phrase | string };

/**
 * How long Run says "Running…" before it becomes Stop (review item U8): a run that is quick to work
 * out never shows Stop, and the second press of a double click on Run cannot stop the run.
 */
export const STOP_AFTER_MS = 1000;

/** What the 3D view shows before a run: the robot at its start, the parcels where they lie. */
function standingStill(
  level: Level,
  robot: RobotProfile,
  trial: Trial,
  /** Where it stands, when not at the level's start: robot B's (ADR 0026). */
  at?: Level['start'],
): SimResult {
  const mat = levelMat(level, robot.id, trial);
  const pushable = solidsOfMat(mat).filter((solid) => !solid.fixed && solid.massG !== null);
  return {
    frames: [
      {
        t: 0,
        pose: at ?? trial.start ?? level.start,
        parts: COURSE_MOVING.map(() => 0),
        objects: pushable.map((solid) => ({
          xMm: solid.xMm,
          yMm: solid.yMm,
          zMm: solid.heightMm / 2,
          turnDeg: solid.turnDeg,
          q: [0, 0, 0, 1] as const,
        })),
      },
    ],
    events: [],
    end: { reason: 'finished' },
    timeMs: 0,
    sensorsMissing: [],
    wallContacts: [],
    physics: {
      pushable,
      contacts: [],
      moving: COURSE_MOVING.map((part) => ({ name: part.submodel, port: part.port })),
    },
    programDrive: null,
  };
}

/**
 * Running a level's program on every version of its mat, and playing one run back: the first
 * that failed, or the one the child picks.
 */
export function useLevelRun(level: Level, course: CourseRobotState) {
  const robot = course.status === 'ready' ? course.robot : null;
  const parts = course.status === 'ready' ? course.parts : null;
  const trials = useMemo(() => levelTrials(level), [level]);
  const [state, setState] = useState<LevelRunState>({ kind: 'idle' });
  const [shownTrial, setShownTrial] = useState(0);
  const [time, setTimeState] = useState(0);
  const [playing, setPlaying] = useState(false);
  /** The view has been drawn (or has failed): until then a run waits, so that nobody misses it. */
  const [drawn, setDrawn] = useState(false);
  const onDrawn = useCallback(() => setDrawn(true), []);
  /** How fast the run plays back: ½, 1 or 2 times as fast as the robot drove. */
  // A drawing takes the robot a while, and there is nothing to look closely for: it starts at 2.
  const [speed, setSpeed] = useState(level.free ? 2 : 1);
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  const [pictures, setPictures] = useState<readonly (ImageBitmap | null)[]>([]);
  /** The names written on the mat, in the language shown; `undefined` until they are known. */
  const names = useMatNames();
  const timeRef = useRef(0);
  const frame = useRef(0);
  /** Where the playback pauses by itself (step through a run, ADR 0028), or null for the end. */
  const stopAt = useRef<number | null>(null);
  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeState(t);
  }, []);
  const trial = trials[shownTrial] ?? trials[0]!;
  const mat = useMemo(() => levelMat(level, robot?.id ?? null, trial), [level, robot, trial]);
  // The 3D view: the whole small mat, each parcel in its own colour, each block in grey.
  const view3d = useMemo(() => {
    const colours: Record<string, number> = {};
    for (const parcel of trial.scene.parcels) {
      colours[parcel.id] = hexColour(SCENE_RGB[parcel.colour]);
    }
    for (const block of trial.scene.obstacles) colours[block.id] = 0x8a8f99;
    const zones = visitZones(trial);
    return {
      colours,
      props: townProps(trial.scene, trial.start ?? level.start, trial.goals),
      snaps: rulerSnaps(trial.scene),
      // The flags to pass, faded as the run visits them (`visits`).
      ...(zones.length > 0 ? { flags: { scene: trial.scene, zones, names: names ?? null } } : {}),
      // The dust the robot cleans up as the run plays (project 6).
      ...(trial.scene.tiles ? { floor: trial.scene } : {}),
      ...(level.free ? { paper: true as const } : {}),
    };
  }, [trial, level, names]);
  // The 3D view's pictures, one for each version of the mat (the page is made anew per level):
  // the first version's first, which the view shows as it opens, then the others one at a time,
  // each in a task of its own, so a slow computer shows the level sooner.
  useEffect(() => {
    if (names === undefined) return;
    let live = true;
    const made: (ImageBitmap | null)[] = trials.map(() => null);
    const next = async (index: number) => {
      const trial = trials[index];
      if (!live || !trial) return;
      made[index] = await scenePicture(trial.scene, names).catch(() => null);
      if (!live) return;
      setPictures([...made]);
      window.setTimeout(() => void next(index + 1), 0);
    };
    void next(0);
    return () => {
      live = false;
    };
  }, [trials, names]);

  /** The last run, for the next one to be laid beside (../lib/learn/last-run.ts). */
  const lastRuns = useRef<readonly TrialRun[]>([]);
  /** The run being worked out, to stop: its worker ends at once (../lib/sim/run.ts). */
  const working = useRef<AbortController | null>(null);
  /** The run has been worked out for STOP_AFTER_MS: Run is now Stop. */
  const [stoppable, setStoppable] = useState(false);
  /** Stop was pressed, or a run worked out, a moment ago: Run waits. */
  const { settling, settle } = useRunWait();
  // Leaving the level ends a run still being worked out, rather than its worker's 30 s.
  useEffect(() => {
    const live = working;
    return () => live.current?.abort();
  }, []);

  const run = useCallback(
    async (
      files: readonly SimFile[],
      program: WorkspaceState,
      controller: ControllerTape | null = null,
      /** Robot B's program, in a level with two robots (ADR 0026). */
      partner: {
        readonly files: readonly SimFile[];
        readonly program: WorkspaceState;
      } | null = null,
    ) => {
      if (!robot) return;
      working.current?.abort();
      const stopper = new AbortController();
      working.current = stopper;
      // Run's own sound (src/lib/sound/); Step by step's run makes none.
      playEffect('start');
      setState({ kind: 'running' });
      setStoppable(false);
      const arm = window.setTimeout(() => setStoppable(true), STOP_AFTER_MS);
      setPlaying(false);
      setTime(0);
      try {
        // A program that keeps the computer busy on one version would on every other: the runs
        // stop at the first (review item U8).
        const runs = await runEachTrial(trials, async (each): Promise<TrialRun> => {
          if (partner && level.partner) {
            // Both robots on one clock, in one worker (ADR 0026).
            const team = await runTeamOnMat(
              teamSimInputs(
                level,
                robot,
                { a: files, b: partner.files },
                scenePixels(each.scene),
                parts,
                each,
              ),
              undefined,
              stopper.signal,
            );
            const verdict = checkTeamRun(
              level,
              team,
              { a: programShape(program), b: programShape(partner.program) },
              footprint(robot),
              each,
            );
            return { trial: each, result: team.robots[0]!.result, verdict, team };
          }
          // The sensors read each version's picture at 1 px/mm.
          const input = levelSimInput(
            level,
            robot,
            files,
            scenePixels(each.scene),
            parts,
            each,
            controller,
          );
          const result = await runOnMat(input, runLimitMs(level), stopper.signal);
          const verdict = checkRun(level, result, programShape(program), footprint(robot), each);
          return { trial: each, result, verdict };
        });
        const failed = runs.findIndex((each) => !each.verdict.passed);
        setShownTrial(failed >= 0 ? failed : 0);
        setState({
          kind: 'done',
          runs,
          verdict: combineRuns(level, runs),
          before: lastRuns.current,
        });
        lastRuns.current = runs;
        setPlaying(true);
      } catch (error) {
        // Stopped: Stop has said so already, or a newer run took its place.
        if (error instanceof SimStopped) return;
        setState({ kind: 'error', said: whyNoRun(error) });
      } finally {
        window.clearTimeout(arm);
        if (working.current === stopper) {
          working.current = null;
          setStoppable(false);
          // A press that came just too late (for Run, or for Stop) must not run it again.
          settle();
        }
      }
    },
    [level, robot, parts, trials, setTime, settle],
  );

  /** Stops the run being worked out, at once, and gives Run back (review item U8). */
  const stop = useCallback(() => {
    const current = working.current;
    if (!current) return;
    working.current = null;
    current.abort();
    setStoppable(false);
    setState({ kind: 'stopped' });
    settle();
  }, [settle]);

  const shownRun = state.kind === 'done' ? (state.runs[shownTrial] ?? null) : null;
  const end = shownRun?.team?.timeMs ?? shownRun?.result.timeMs ?? 0;
  /** Where each robot went the last time, when that is another way than now; `null`: none did. */
  const last = useMemo(() => {
    const before = state.kind === 'done' ? state.before[shownTrial] : undefined;
    // A drawing's line is the run itself; a program that says where it thinks it is has its ghost.
    if (!shownRun || !before || level.free || navTrace(shownRun.result.events)) return null;
    const framesOf = (run: TrialRun) =>
      run.team ? run.team.robots.map((each) => each.result.frames) : [run.result.frames];
    const now = framesOf(shownRun);
    const runs = framesOf(before).flatMap((frames, k) => lastRunOf(frames, now[k] ?? []) ?? []);
    return runs.length > 0 ? runs : null;
  }, [state, shownTrial, shownRun, level]);
  const view = useMemo(() => (last ? { ...view3d, last } : view3d), [view3d, last]);
  const lastWord = useMemo(
    () => (last && robot ? wordPlace(last, footprint(robot), mat) : null),
    [last, robot, mat],
  );
  // When the run shown visited each flag of `view3d.flags`, by the check's own rule (a team's by
  // the robot each goal is about); none before a run.
  const visits = useMemo(
    () =>
      shownRun
        ? visitsOf(
            shownRun.trial,
            shownRun.team ? shownRun.team.robots.map((each) => each.result) : [shownRun.result],
          )
        : null,
    [shownRun],
  );
  useEffect(() => {
    if (!playing || !drawn || !shownRun) return;
    let last = performance.now();
    const tick = (now: number) => {
      const until = Math.min(end, stopAt.current ?? end);
      const next = Math.min(until, timeRef.current + (now - last) * speedRef.current);
      last = now;
      setTime(next);
      if (next >= until) {
        stopAt.current = null;
        setPlaying(false);
      } else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [playing, drawn, shownRun, end, setTime]);

  const still = useMemo(
    () => (robot ? standingStill(level, robot, trial) : null),
    [level, robot, trial],
  );
  // Robot B: standing at its start, or its run (ADR 0026).
  const partnerStill = useMemo(
    () => (robot && level.partner ? [standingStill(level, robot, trial, level.partner.start)] : []),
    [level, robot, trial],
  );
  const partners = useMemo(
    () => shownRun?.team?.robots.slice(1).map((each) => each.result) ?? partnerStill,
    [shownRun, partnerStill],
  );
  const reset = useCallback(() => {
    // A run still being worked out is not wanted any more.
    working.current?.abort();
    working.current = null;
    setStoppable(false);
    setState({ kind: 'idle' });
    setPlaying(false);
    setTime(0);
  }, [setTime]);

  /**
   * Step through a run (ADR 0028, D6 B): the version of the mat shown, run again with the copy of
   * the program marked for it, which notes each block as it starts. The ordinary run and its
   * verdict stay as they are; the page checks that this run ended where that one did.
   */
  const stepRun = useCallback(
    async (
      files: readonly SimFile[],
      controller: ControllerTape | null,
      partnerFiles: readonly SimFile[] | null = null,
    ): Promise<{ readonly result: SimResult; readonly team: TeamResult | null } | null> => {
      if (!robot) return null;
      const each = trials[shownTrial] ?? trials[0]!;
      if (partnerFiles && level.partner) {
        const team = await runTeamOnMat(
          teamSimInputs(
            level,
            robot,
            { a: files, b: partnerFiles },
            scenePixels(each.scene),
            parts,
            each,
          ),
        );
        return { result: team.robots[0]!.result, team };
      }
      const input = levelSimInput(
        level,
        robot,
        files,
        scenePixels(each.scene),
        parts,
        each,
        controller,
      );
      return { result: await runOnMat(input, runLimitMs(level)), team: null };
    },
    [level, robot, parts, trials, shownTrial],
  );

  return {
    state,
    run,
    /** Stops the run being worked out (when `stoppable`). */
    stop,
    /** The run has been worked out for a while: Run is Stop. */
    stoppable: state.kind === 'running' && stoppable,
    /** Stop was pressed a moment ago: Run waits a little. */
    settling,
    reset,
    trials,
    shownTrial,
    /** Shows another version of the mat, and plays its run from the start. */
    showTrial: (index: number) => {
      setShownTrial(index);
      setTime(0);
      setPlaying(state.kind === 'done');
    },
    mat,
    view3d: view,
    /** The run to show: the last one on the version shown, or the robot standing at its start. */
    shown: shownRun?.result ?? still,
    /** In a level with two robots: robot B's run, or robot B standing at its start. */
    partners,
    picture: pictures[shownTrial] ?? null,
    /** Where the word about the last run goes, when its dashes are on the mat (`view3d.last`). */
    lastWord,
    /** The flags of `view3d.flags` and when the run shown visited each; `null` before a run. */
    visits,
    time,
    end,
    playing,
    /** The view tells that it has been drawn for the first time, or cannot be. */
    onDrawn,
    /** The playback goes on: it is playing, and there is a view to see it in. */
    moving: playing && drawn,
    /** Playback finished (or was skipped): the verdict can show. */
    finished: state.kind === 'done' && !playing,
    replay: () => {
      setTime(0);
      setPlaying(true);
    },
    speed,
    setSpeed,
    skip: () => {
      setPlaying(false);
      setTime(end);
    },
    stepRun,
    /** The robot at this time, paused (step through a run). */
    seek: (t: number) => {
      stopAt.current = null;
      setPlaying(false);
      setTime(Math.max(0, Math.min(end, t)));
    },
    /** Plays from now to this time, then pauses there (Next, in step through a run). */
    playTo: (t: number) => {
      const target = Math.max(0, Math.min(end, t));
      if (target <= timeRef.current) {
        stopAt.current = null;
        setPlaying(false);
        setTime(target);
        return;
      }
      stopAt.current = target;
      setPlaying(true);
    },
    /** Pauses where the playback is. */
    pause: () => {
      stopAt.current = null;
      setPlaying(false);
    },
  };
}

/** Pixels to a millimetre in the mat picture for printing: 4, about 100 dots an inch. */
const PRINT_PER_MM = 4;

/**
 * Downloads a level's mat as a picture that prints at its real size (src/lib/learn/png-density.ts):
 * the shapes and names at 4 pixels per mm. Gives false if the browser could not make it.
 */
export function useMatDownload(): (scene: Scene, fileName: string) => Promise<boolean> {
  const names = useLabelTexts();
  return useCallback(
    async (scene, fileName) => {
      try {
        const canvas = sceneCanvas(scene, PRINT_PER_MM, { names });
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
        if (!blob) return false;
        const png = withDensity(new Uint8Array(await blob.arrayBuffer()), PRINT_PER_MM);
        downloadBlob(fileName, new Blob([png], { type: 'image/png' }));
        return true;
      } catch {
        return false;
      }
    },
    [names],
  );
}

/**
 * The name on the certificates: the learner's (ADR 0031, D4), kept in this browser only (and never
 * sent anywhere). Typing it on a certificate renames the learner.
 */
export function useLearnerName(): [string, (name: string) => void] {
  const { current, rename } = useLearners();
  const setName = useCallback((next: string) => rename(current.id, next), [rename, current.id]);
  return [current.name, setName];
}
