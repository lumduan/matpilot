'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { cleanProgramName, parseProgramFile } from '@/lib/blocks/program-file';
import { phrase, type Phrase } from '@/lib/i18n/phrase';
import type { Said } from '@/lib/learn/said';
import type { Mat, MatPlacement } from '@/lib/mats/mat';
import { solidsOfMat } from '@/lib/mats/mat';
import { readLdraw } from '@/lib/ldraw/model';
import { movingGeometry, type MovingGeometry, type RobotBox } from '@/lib/ldraw/moving';
import { robotFromModel } from '@/lib/ldraw/robot-from-model';
import { loadBoxTable } from './useLdrawBoxes';
import { useRunWait } from './useRunWait';
import type { StoppedProgram } from './useStoppedBlock';
import { matPixels } from '@/lib/mats/picture';
import { MOTOR_TOP_SPEED_DEG_S } from '@/lib/robots/motion';
import type { RobotProfile } from '@/lib/robots/profile';
import type { RulesProfile } from '@/lib/robots/rules';
import type { Frame, Pose } from '@/lib/sim/engine';
import { HANDOFF_KEY, readHandoff } from '@/lib/sim/handoff';
import { reviewRun, type RunReview } from '@/lib/sim/review';
import { runOnMat } from '@/lib/sim/run';
import { runSpread } from '@/lib/sim/spread';
import { newDriftSeed } from '@/lib/sim/drift';
import type { SimFile, SimInput, SimResult, SimSensor } from '@/lib/sim/runner';
import { footprint } from '@/lib/robots/shape';
import type { MatPixels } from '@/lib/sim/sensors';
import { playEffect } from '@/lib/sound/player';

/**
 * Running a program on the mat and playing it back (ADR 0016, steps 7c and 7d). The program is
 * the one the Blocks page last made (handed over in this browser), or a program file loaded here.
 * The robot's sensors read the mat (src/lib/sim/sensors.ts): the colour sensor its picture, the
 * distance and touch sensors its edges and the solid objects marked on it. From the robot's
 * drift, the spread shows where the real robot may end (src/lib/sim/spread.ts). With "drive like
 * a real robot" (ADR 0027, step 17a), each Run is another slightly wrong robot, drawn from that
 * drift with a new seed (src/lib/sim/drift.ts). A run still being worked out can be stopped, as on
 * a Learn level (ADR 0016, amendment of 2026-12-23): its worker ends at once.
 */

/** Without rules, a run stops after this long. */
export const DEFAULT_RUN_SECONDS = 120;

/** A program file larger than this is not one (as on the Blocks page), bytes. */
const MAX_FILE_BYTES = 2_000_000;

export type ProgramSource =
  | { readonly kind: 'blocks' }
  | {
      readonly kind: 'file';
      readonly name: string;
      readonly files: readonly SimFile[];
      /** The file's blocks, which its Python was made from; none for a drawn path. */
      readonly saved?: Pick<StoppedProgram, 'tabs' | 'robot'>;
    };

export type RunState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | {
      readonly kind: 'done';
      readonly result: SimResult;
      readonly review: RunReview;
      /** For a run that stopped with an error: the blocks that ran, to find the one it stopped at. */
      readonly stopped: StoppedProgram | null;
    }
  /** Stop was pressed while the run was being worked out. */
  | { readonly kind: 'stopped' }
  /** `said`: what the page says, in its language; an engine's own words as they are. */
  | { readonly kind: 'error'; readonly said: Phrase | string };

/**
 * The program a run stopped in with an error: the loaded file's blocks, or those the Blocks page
 * keeps in this browser. They may have changed there since the run began, so the files that ran go
 * with them (src/lib/blocks/headless.ts `stoppedBlock`).
 */
async function stoppedProgram(
  source: ProgramSource,
  files: readonly SimFile[],
  result: SimResult,
): Promise<StoppedProgram | null> {
  const { end, trace } = result;
  if (end.reason !== 'error' || !trace) return null;
  if (source.kind === 'file') return source.saved ? { ...source.saved, files, trace } : null;
  // Loaded only now: a page that runs programs well has no use for the Blocks page's own code.
  const kept = await import('./useBlocksEditor').catch(() => null);
  const program = kept?.readSavedProgram();
  return kept && program
    ? { tabs: program.tabs, robot: kept.readSavedMeta().robot, files, trace }
    : null;
}

function subscribe(listener: () => void): () => void {
  window.addEventListener('storage', listener);
  window.addEventListener('focus', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('focus', listener);
  };
}

const readRaw = () => {
  try {
    return window.localStorage.getItem(HANDOFF_KEY);
  } catch {
    return null;
  }
};

/** The pose at time `t`, between the two frames around it. */
export function poseAt(frames: readonly Frame[], t: number): Pose | null {
  if (frames.length === 0) return null;
  let low = 0;
  let high = frames.length - 1;
  if (t <= frames[0]!.t) return frames[0]!.pose;
  if (t >= frames[high]!.t) return frames[high]!.pose;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle;
  }
  const a = frames[low]!;
  const b = frames[high]!;
  const k = (t - a.t) / (b.t - a.t || 1);
  return {
    xMm: a.pose.xMm + (b.pose.xMm - a.pose.xMm) * k,
    yMm: a.pose.yMm + (b.pose.yMm - a.pose.yMm) * k,
    headingDeg: a.pose.headingDeg + (b.pose.headingDeg - a.pose.headingDeg) * k,
  };
}

/** The robot's sensors as the simulation takes them. */
export const simSensors = (robot: RobotProfile): SimSensor[] =>
  robot.sensors.map((sensor) => ({
    type: sensor.type,
    port: sensor.port,
    xMm: sensor.xMm,
    yMm: sensor.yMm,
    facing: sensor.facing,
  }));

export function useMatRun(
  mat: Mat | null,
  robot: RobotProfile | null,
  placement: MatPlacement | null,
  rules: RulesProfile | null,
  picture: ImageBitmap | null,
) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const handoff = useMemo(() => readHandoff(raw), [raw]);
  const [source, setSource] = useState<ProgramSource>({ kind: 'blocks' });
  const [state, setState] = useState<RunState>({ kind: 'idle' });
  const [time, setTimeState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showSpread, setShowSpread] = useState(true);
  /** Solid objects and stalls (ADR 0020, step 13a): on unless turned off for this page. */
  const [physics, setPhysics] = useState(true);
  /** Drive like a real robot (ADR 0027, step 17a): off unless turned on for this page. */
  const [realRobot, setRealRobot] = useState(false);
  const frame = useRef(0);
  // The playhead, also kept here so the animation reads it without waiting for a render.
  const timeRef = useRef(0);
  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeState(t);
  }, []);

  const files = source.kind === 'blocks' ? (handoff?.files ?? null) : source.files;
  const programName = source.kind === 'blocks' ? (handoff?.name ?? null) : source.name;
  const problems = source.kind === 'blocks' ? (handoff?.problems ?? 0) : 0;
  /** Why Run is off: the page says it in its language. */
  const blocked = useMemo(
    (): Phrase | null =>
      !mat || !robot || !placement
        ? phrase('matrun.blocked.place')
        : !files
          ? phrase('matrun.blocked.program')
          : problems === 1
            ? phrase('matrun.blocked.problem')
            : problems > 1
              ? phrase('matrun.blocked.problems', { n: problems })
              : null,
    [mat, robot, placement, files, problems],
  );
  const seconds = rules?.runSeconds ?? DEFAULT_RUN_SECONDS;
  // The picture at 1 px/mm, made once per picture, and only for a robot with a colour sensor.
  const pixels = useRef<{ picture: ImageBitmap; size: string; pixels: MatPixels | null } | null>(
    null,
  );
  const pixelsFor = useCallback(
    (forMat: Mat, forRobot: RobotProfile): MatPixels | null => {
      if (!picture || !forRobot.sensors.some((sensor) => sensor.type === 'color')) return null;
      const size = `${forMat.widthMm}x${forMat.heightMm}`;
      const cached = pixels.current;
      if (cached && cached.picture === picture && cached.size === size) return cached.pixels;
      const made = matPixels(picture, forMat.widthMm, forMat.heightMm);
      pixels.current = { picture, size, pixels: made };
      return made;
    },
    [picture],
  );

  /** The run being worked out, to stop: its worker ends at once (src/lib/sim/run.ts). */
  const working = useRef<AbortController | null>(null);
  /** Stop was pressed, or a run worked out, a moment ago: Run waits. */
  const { settling, settle } = useRunWait();
  /** Ends a run still being worked out; whether there was one. */
  const giveUp = useCallback((): boolean => {
    const current = working.current;
    working.current = null;
    current?.abort();
    return current !== null;
  }, []);
  // Leaving the page ends a run still being worked out, rather than its worker's 30 s.
  useEffect(() => () => void giveUp(), [giveUp]);

  /** Runs the chosen program, or `override` (which becomes the chosen one): a drawn path. */
  const run = useCallback(
    async (override?: ProgramSource) => {
      const runFiles = override ? (override.kind === 'file' ? override.files : null) : files;
      if (override) setSource(override);
      if ((!override && blocked) || !mat || !robot || !placement || !runFiles) return;
      giveUp();
      const stopper = new AbortController();
      working.current = stopper;
      // Run's own sound, on the press itself (src/lib/sound/).
      playEffect('start');
      setState({ kind: 'running' });
      setPlaying(false);
      setTime(0);
      try {
        // Moving parts (ADR 0020, 13c): from the robot's LEGO model, with the parts' sizes.
        let parts: { moving: MovingGeometry[]; body: RobotBox[] } | null = null;
        const settings = robot.model?.moving ?? [];
        if (physics && robot.model && settings.length > 0) {
          const table = await loadBoxTable();
          const read = readLdraw(robot.model.text, robot.model.fileName);
          const found = read.ok
            ? robotFromModel(read.model, table, { turned: robot.model.turned })
            : null;
          if (read.ok && found?.ok) {
            const geometry = movingGeometry(read.model, found.robot.frame, table, settings);
            parts = { moving: geometry.parts, body: geometry.body };
          }
        }
        // Stopped while the parts' sizes were loading: nothing to run.
        if (stopper.signal.aborted) return;
        const input: SimInput = {
          files: runFiles,
          robot: {
            wheelDiameterMm: robot.wheels.diameterMm,
            trackMm: robot.wheels.trackMm,
            left: robot.drive.left,
            right: robot.drive.right,
            mirrored: robot.drive.mirrored,
            motorTopSpeedDegS: MOTOR_TOP_SPEED_DEG_S[robot.drive.motor],
            outline: footprint(robot),
            heightMm: robot.body.heightMm,
          },
          start: { xMm: placement.xMm, yMm: placement.yMm, headingDeg: placement.headingDeg },
          timeLimitMs: seconds * 1000,
          driveSpeed:
            robot.speed.mode === 'set'
              ? {
                  straightSpeed: robot.speed.straightMmS,
                  straightAcceleration: robot.speed.straightAccelerationMmS2,
                  turnRate: robot.speed.turnRateDegS,
                  turnAcceleration: robot.speed.turnAccelerationDegS2,
                }
              : null,
          sensors: simSensors(robot),
          mat: {
            widthMm: mat.widthMm,
            heightMm: mat.heightMm,
            pixels: pixelsFor(mat, robot),
            walls: mat.walls,
            objects: mat.areas
              .filter((area) => area.kind === 'object')
              .map(({ xMm, yMm, widthMm, heightMm }) => ({ xMm, yMm, widthMm, heightMm })),
          },
          physics: physics
            ? {
                solids: solidsOfMat(mat),
                ...(parts ? { moving: parts.moving, body: parts.body } : {}),
              }
            : null,
          // Each Run is another robot: a new seed every time.
          ...(realRobot
            ? {
                drift: {
                  seed: newDriftSeed(),
                  perMetreMm: robot.drift.perMetreMm,
                  per90Deg: robot.drift.per90Deg,
                },
              }
            : {}),
        };
        const result = await runOnMat(input, undefined, stopper.signal);
        const stopped = await stoppedProgram(override ?? source, runFiles, result);
        if (stopper.signal.aborted) return;
        setState({ kind: 'done', result, review: reviewRun(result, robot, mat), stopped });
        setPlaying(true);
      } catch (error) {
        // Stopped: Stop has said so already, or something else took the run's place.
        if (stopper.signal.aborted) return;
        setState({
          kind: 'error',
          said: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (working.current === stopper) {
          working.current = null;
          // The second press of a double click on Run must not run it again.
          settle();
        }
      }
    },
    [
      blocked,
      mat,
      robot,
      placement,
      source,
      files,
      seconds,
      setTime,
      pixelsFor,
      physics,
      realRobot,
      giveUp,
      settle,
    ],
  );

  /** Stops the run being worked out, at once, and gives Run back after a moment. */
  const stop = useCallback(() => {
    if (!giveUp()) return;
    setState({ kind: 'stopped' });
    settle();
  }, [giveUp, settle]);

  const end = state.kind === 'done' ? state.result.timeMs : 0;

  // Playback: real time times the chosen speed.
  useEffect(() => {
    if (!playing || state.kind !== 'done') return;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(end, timeRef.current + (now - last) * speed);
      last = now;
      setTime(next);
      if (next >= end) setPlaying(false);
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [playing, speed, state.kind, end, setTime]);

  /**
   * Opens a program file to run on the mat. Its Python is made again from its blocks, as the
   * Blocks page makes it: never the Python the file carries, which could do what the blocks do
   * not show.
   */
  const loadFile = useCallback(
    async (file: File): Promise<Said | null> => {
      if (file.size > MAX_FILE_BYTES) return { key: 'files.tooLargeProgram' };
      let text: string;
      try {
        text = await file.text();
      } catch {
        return { key: 'learn.unreadable' };
      }
      const parsed = parseProgramFile(text, file.name);
      if (!parsed.ok) return parsed.said;
      let generated;
      try {
        const { generateSaved } = await import('@/lib/blocks/headless');
        generated = generateSaved(parsed.tabs, parsed.robot);
      } catch {
        return { key: 'matrun.file.failed' };
      }
      const problem = generated.problems[0];
      if (problem) {
        return { key: 'matrun.file.problem', values: { problem: problem.message } };
      }
      const files = generated.files.map((file) => ({ name: file.name, code: file.code }));
      // The last program's run, if it is still being worked out, is not wanted any more.
      giveUp();
      const saved = { tabs: parsed.tabs, robot: parsed.robot };
      setSource({ kind: 'file', name: cleanProgramName(parsed.name), files, saved });
      setState({ kind: 'idle' });
      return null;
    },
    [giveUp],
  );

  const reset = useCallback(() => {
    giveUp();
    setState({ kind: 'idle' });
    setPlaying(false);
    setTime(0);
  }, [giveUp, setTime]);

  const pose = state.kind === 'done' ? poseAt(state.result.frames, time) : null;
  // Where the real robot may end, from its drift: worked out once per run (and drift).
  const frames = state.kind === 'done' ? state.result.frames : null;
  const spread = useMemo(
    () => (frames && robot && mat ? runSpread(frames, robot, mat) : null),
    [frames, robot, mat],
  );

  return {
    source,
    setSource,
    handoff,
    programName,
    blocked,
    seconds,
    physics,
    setPhysics,
    realRobot,
    setRealRobot,
    /** The chosen robot's drift (Robots page), which "drive like a real robot" draws from. */
    robotDrift: robot?.drift ?? null,
    /** On belts, which slip sideways as a real robot turns; the run does not (ADR 0047). */
    onTracks: robot?.tracks !== undefined,
    state,
    run,
    stop,
    settling,
    reset,
    loadFile,
    time,
    seek: (t: number) => {
      setPlaying(false);
      setTime(t);
    },
    playing,
    play: () => {
      if (timeRef.current >= end) setTime(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    speed,
    setSpeed,
    pose,
    end,
    spread,
    showSpread,
    setShowSpread,
  };
}

export type MatRun = ReturnType<typeof useMatRun>;
