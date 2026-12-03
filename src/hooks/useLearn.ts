'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readLdraw } from '@/lib/ldraw/model';
import { movingGeometry, type MovingGeometry, type RobotBox } from '@/lib/ldraw/moving';
import type { BoxTable } from '@/lib/ldraw/parts';
import { robotFromModel } from '@/lib/ldraw/robot-from-model';
import { checkRun, type Verdict } from '@/lib/learn/check';
import {
  COURSE_MOVING,
  COURSE_ROBOT_FILE,
  COURSE_ROBOT_URL,
  courseRobot,
} from '@/lib/learn/course-robot';
import type { Level } from '@/lib/learn/level';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { NO_PROGRESS, PROGRESS_KEY, readProgress, type Progress } from '@/lib/learn/progress';
import { levelMat, levelSimInput } from '@/lib/learn/run-input';
import { SCENE_RGB, scenePixels } from '@/lib/learn/scene';
import { scenePicture } from '@/lib/learn/scene-picture';
import { solidsOfMat } from '@/lib/mats/mat';
import type { RobotProfile } from '@/lib/robots/profile';
import { footprint } from '@/lib/robots/shape';
import { runOnMat } from '@/lib/sim/run';
import type { SimFile, SimResult } from '@/lib/sim/runner';
import { loadBoxTable } from './useLdrawBoxes';

/**
 * The Learn course on the page (ADR 0022): the child's progress in this browser, the course robot
 * (the example claw robot, with its claw), and running a level's program on its mat.
 */

export function useLearnProgress() {
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const read = () => {
      try {
        const saved = window.localStorage.getItem(PROGRESS_KEY);
        setProgress(saved === null ? NO_PROGRESS : readProgress(JSON.parse(saved)));
      } catch {
        setProgress(NO_PROGRESS);
      }
      setLoaded(true);
    };
    read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === PROGRESS_KEY) read();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const update = useCallback((change: (progress: Progress) => Progress) => {
    setProgress((was) => {
      const next = change(was);
      try {
        window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // Not remembered in this browser; the level still works.
      }
      return next;
    });
  }, []);
  return { progress, loaded, update };
}

export type CourseRobotState =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly robot: RobotProfile;
      readonly table: BoxTable;
      readonly parts: { readonly moving: MovingGeometry[]; readonly body: RobotBox[] };
    }
  | { readonly status: 'error'; readonly message: string };

/** The course robot, from its model and the LEGO parts' sizes, loaded once. */
export function useCourseRobot(): CourseRobotState {
  const [state, setState] = useState<CourseRobotState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    (async () => {
      const [table, text] = await Promise.all([
        loadBoxTable(),
        fetch(COURSE_ROBOT_URL).then((response) => {
          if (!response.ok) throw new Error(`The robot's model did not load (${response.status}).`);
          return response.text();
        }),
      ]);
      const robot = courseRobot(text, table);
      const read = readLdraw(text, COURSE_ROBOT_FILE);
      const found = read.ok ? robotFromModel(read.model, table) : null;
      if (!robot || !read.ok || !found?.ok) throw new Error('The robot’s model could not be read.');
      const geometry = movingGeometry(read.model, found.robot.frame, table, COURSE_MOVING);
      const parts = { moving: geometry.parts, body: geometry.body };
      if (live) setState({ status: 'ready', robot, table, parts });
    })().catch((error: unknown) => {
      if (live) {
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : 'The robot could not be loaded.',
        });
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return state;
}

export type LevelRunState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running' }
  | { readonly kind: 'done'; readonly result: SimResult; readonly verdict: Verdict }
  | { readonly kind: 'error'; readonly message: string };

const hex = (rgb: readonly [number, number, number]) => (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];

/** What the 3D view shows before a run: the robot at its start, the parcels where they lie. */
function standingStill(level: Level, robot: RobotProfile): SimResult {
  const mat = levelMat(level, robot.id);
  const pushable = solidsOfMat(mat).filter((solid) => !solid.fixed && solid.massG !== null);
  return {
    frames: [
      {
        t: 0,
        pose: level.start,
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

/** Running a level's program, and playing the run back. */
export function useLevelRun(level: Level, course: CourseRobotState) {
  const robot = course.status === 'ready' ? course.robot : null;
  const parts = course.status === 'ready' ? course.parts : null;
  const [state, setState] = useState<LevelRunState>({ kind: 'idle' });
  const [time, setTimeState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [picture, setPicture] = useState<ImageBitmap | null>(null);
  const timeRef = useRef(0);
  const frame = useRef(0);
  const setTime = useCallback((t: number) => {
    timeRef.current = t;
    setTimeState(t);
  }, []);
  // The sensors' picture at 1 px/mm, and the 3D view's, once per level (the page is made anew
  // for each level).
  const pixels = useMemo(() => scenePixels(level.scene), [level]);
  const mat = useMemo(() => levelMat(level, robot?.id ?? null), [level, robot]);
  // The 3D view: the whole small mat, each parcel in its own colour, each block in grey.
  const view3d = useMemo(() => {
    const colours: Record<string, number> = {};
    for (const parcel of level.scene.parcels) colours[parcel.id] = hex(SCENE_RGB[parcel.colour]);
    for (const block of level.scene.obstacles) colours[block.id] = 0x8a8f99;
    return { colours };
  }, [level]);
  useEffect(() => {
    let live = true;
    scenePicture(level.scene).then(
      (made) => live && setPicture(made),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [level]);

  const run = useCallback(
    async (files: readonly SimFile[], program: WorkspaceState) => {
      if (!robot) return;
      setState({ kind: 'running' });
      setPlaying(false);
      setTime(0);
      try {
        const result = await runOnMat(levelSimInput(level, robot, files, pixels, parts));
        const verdict = checkRun(level, result, programShape(program), footprint(robot));
        setState({ kind: 'done', result, verdict });
        setPlaying(true);
      } catch (error) {
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [level, robot, parts, pixels, setTime],
  );

  const end = state.kind === 'done' ? state.result.timeMs : 0;
  useEffect(() => {
    if (!playing || state.kind !== 'done') return;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(end, timeRef.current + (now - last));
      last = now;
      setTime(next);
      if (next >= end) setPlaying(false);
      else frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [playing, state.kind, end, setTime]);

  const still = useMemo(() => (robot ? standingStill(level, robot) : null), [level, robot]);
  const reset = useCallback(() => {
    setState({ kind: 'idle' });
    setPlaying(false);
    setTime(0);
  }, [setTime]);

  return {
    state,
    run,
    reset,
    mat,
    view3d,
    /** The run to show: the last one, or the robot standing at its start. */
    shown: state.kind === 'done' ? state.result : still,
    picture,
    time,
    end,
    playing,
    /** Playback finished (or was skipped): the verdict can show. */
    finished: state.kind === 'done' && !playing,
    replay: () => {
      setTime(0);
      setPlaying(true);
    },
    skip: () => {
      setPlaying(false);
      setTime(end);
    },
  };
}
