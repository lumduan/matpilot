'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { MAIN_TAB_NAME } from '@/lib/blocks/program-file';
import { checkRun, checkTeamRun } from '@/lib/learn/check';
import type { Level } from '@/lib/learn/level';
import { programShape, type WorkspaceState } from '@/lib/learn/program';
import { levelSimInput, teamSimInputs } from '@/lib/learn/run-input';
import { scenePixels } from '@/lib/learn/scene';
import { teamGenerate, type TeamRobot } from '@/lib/learn/team';
import {
  loopTime,
  onceEnd,
  passPrograms,
  passRun,
  passTrial,
  type PassRun,
} from '@/lib/learn/watch';
import { footprint } from '@/lib/robots/shape';
import { SimStopped, runOnMat, runTeamOnMat } from '@/lib/sim/run';
import type { CourseRobotState } from './useLearn';

/**
 * Watch how to pass (a prototype, 2026-12-17; src/lib/learn/watch.ts): the level's own solution
 * run once in the simulation's worker, as the page runs a child's program, and kept as playback
 * only. The blocks are made into Python here and dropped: what the panel gets is `PassRun`.
 */

type ReadyRobot = Extract<CourseRobotState, { status: 'ready' }>;

export type PassRunState =
  /** Not asked for yet: the page is still loading, or the panel has not been on screen. */
  | { readonly status: 'waiting' }
  | { readonly status: 'working' }
  | { readonly status: 'ready'; readonly run: PassRun }
  /** It could not be run here, or did not pass: the panel is not shown. */
  | { readonly status: 'none' };

/** The runs worked out in this page, by level, the most recently used last. A few at most. */
const kept = new Map<string, PassRun>();
const KEPT = 8;

function keep(id: string, run: PassRun) {
  kept.delete(id);
  kept.set(id, run);
  while (kept.size > KEPT) kept.delete(kept.keys().next().value!);
}

/** The level's solution on the first version of its mat, playback only; `null` if it failed. */
async function workOut(
  level: Level,
  course: ReadyRobot,
  signal: AbortSignal,
): Promise<PassRun | null> {
  const { robot, parts } = course;
  const programs = passPrograms(level);
  const trial = passTrial(level);
  const pixels = scenePixels(trial.scene);
  // Blockly is loaded by now: the page's own editor loaded it first.
  const { generateSaved } = await import('@/lib/blocks/headless');
  const python = (workspace: WorkspaceState, who: TeamRobot | null) =>
    generateSaved([{ name: MAIN_TAB_NAME, workspace: workspace as object }], robot, {
      ...(who ? teamGenerate(who) : {}),
    });
  if (programs.b && level.partner) {
    const a = python(programs.a, 'A');
    const b = python(programs.b, 'B');
    if (a.problems.length > 0 || b.problems.length > 0) return null;
    const team = await runTeamOnMat(
      teamSimInputs(level, robot, { a: a.files, b: b.files }, pixels, parts, trial),
      undefined,
      signal,
    );
    const verdict = checkTeamRun(
      level,
      team,
      { a: programShape(programs.a), b: programShape(programs.b) },
      footprint(robot),
      trial,
    );
    const [first, ...others] = team.robots;
    if (!verdict.passed || !first) return null;
    return passRun(
      first.result,
      others.map((each) => each.result),
    );
  }
  const a = python(programs.a, null);
  if (a.problems.length > 0) return null;
  // A level driven by a recording of the controller plays it, as the level page does.
  const result = await runOnMat(
    levelSimInput(level, robot, a.files, pixels, parts, trial),
    undefined,
    signal,
  );
  const verdict = checkRun(level, result, programShape(programs.a), footprint(robot), trial);
  return verdict.passed ? passRun(result) : null;
}

/** Calls `then` when the browser has a moment, after the page has drawn itself. */
function whenIdle(then: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(then, { timeout: 2500 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(then, 500);
  return () => window.clearTimeout(id);
}

/**
 * The level's pass, worked out once `start` (the page has loaded and the panel is on screen), and
 * kept for this page: going back to a level shows it at once.
 */
export function usePassRun(level: Level, course: CourseRobotState, start: boolean): PassRunState {
  const [worked, setWorked] = useState<{
    readonly id: string;
    readonly state: PassRunState;
  } | null>(null);
  const ready = course.status === 'ready' ? course : null;
  useEffect(() => {
    if (!start || !ready || kept.has(level.id)) return;
    const stopper = new AbortController();
    let live = true;
    const cancel = whenIdle(() => {
      if (!live) return;
      setWorked({ id: level.id, state: { status: 'working' } });
      workOut(level, ready, stopper.signal).then(
        (run) => {
          if (run) keep(level.id, run);
          if (live) {
            setWorked({
              id: level.id,
              state: run ? { status: 'ready', run } : { status: 'none' },
            });
          }
        },
        (error: unknown) => {
          if (live && !(error instanceof SimStopped)) {
            setWorked({ id: level.id, state: { status: 'none' } });
          }
        },
      );
    });
    return () => {
      live = false;
      cancel();
      stopper.abort();
    };
  }, [start, ready, level]);
  if (course.status === 'error') return { status: 'none' };
  const known = kept.get(level.id);
  if (known) return { status: 'ready', run: known };
  return worked?.id === level.id ? worked.state : { status: 'waiting' };
}

/** Draws at most this often while playing, ms: about 30 times a second, for a small view. */
const FRAME_MS = 1000 / 30;

/**
 * The time of the run to show, looping while `playing`: still at the start a moment, the run, still
 * at the end a moment, again. `once` (less motion asked for): it plays to the end and `onEnded`.
 */
export function usePassLoop(
  timeMs: number | null,
  playing: boolean,
  once: boolean,
  onEnded: () => void,
): { readonly time: number; readonly restart: () => void } {
  const elapsed = useRef(0);
  const [time, setTime] = useState(0);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  }, [onEnded]);
  useEffect(() => {
    if (!playing || timeMs === null) return;
    let last = performance.now();
    let drawn = -Infinity;
    let frame = 0;
    const tick = (now: number) => {
      elapsed.current += Math.max(0, now - last);
      last = now;
      if (once && elapsed.current >= onceEnd(timeMs)) {
        elapsed.current = onceEnd(timeMs);
        setTime(timeMs);
        ended.current();
        return;
      }
      if (now - drawn >= FRAME_MS - 1) {
        drawn = now;
        setTime(loopTime(elapsed.current, timeMs));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, timeMs, once]);
  const restart = useCallback(() => {
    elapsed.current = 0;
    setTime(0);
  }, []);
  return { time, restart };
}

/** Whether the element is on screen (a fifth of it at least), and whether it has been. */
export function useOnScreen(element: RefObject<Element | null>): {
  readonly shown: boolean;
  readonly seen: boolean;
} {
  const [shown, setShown] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const target = element.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const now = entries.some((entry) => entry.isIntersecting);
        setShown(now);
        if (now) setSeen(true);
      },
      { threshold: 0.2 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [element]);
  return { shown, seen };
}

const subscribeVisibility = (changed: () => void) => {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
};

/** Whether the page's tab is the one shown. */
export const usePageShown = (): boolean =>
  useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== 'hidden',
    () => true,
  );

const LESS_MOTION = '(prefers-reduced-motion: reduce)';

const subscribeMotion = (changed: () => void) => {
  const query = window.matchMedia(LESS_MOTION);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/** Whether the device asks for less motion. */
export const useLessMotion = (): boolean =>
  useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(LESS_MOTION).matches,
    () => false,
  );

/**
 * The small view's pixels to a CSS pixel: fewer on a phone (a coarse pointer on a small screen),
 * where the page's own 3D view draws too.
 */
export function smallViewPixelRatio(): number | undefined {
  if (typeof window === 'undefined') return undefined;
  const phone =
    window.matchMedia('(pointer: coarse)').matches &&
    Math.min(window.screen.width, window.screen.height) < 600;
  return Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
}
