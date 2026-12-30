'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { HubFaces } from '@/components/HubFace';
import { Icon } from '@/components/Icon';
import type { CourseRobotState } from '@/hooks/useLearn';
import { useMatNames } from '@/hooks/useLevelTexts';
import { useWords } from '@/hooks/useLocale';
import { useRunView3d } from '@/hooks/useRunView3d';
import { sayPhrase } from '@/lib/i18n/phrase';
import {
  smallViewPixelRatio,
  useLessMotion,
  useOnScreen,
  usePageShown,
  usePassLoop,
  usePassRun,
  type PassRunState,
} from '@/hooks/useWatchToPass';
import type { BoxTable } from '@/lib/ldraw/parts';
import { visitFades, visitsOf } from '@/lib/learn/check';
import type { Level } from '@/lib/learn/level';
import { levelMat } from '@/lib/learn/run-input';
import { GRID_LINE_SEEN } from '@/lib/learn/scene';
import { sceneCanvas } from '@/lib/learn/scene-picture';
import { passLook, passTrial, type PassRun } from '@/lib/learn/watch';
import type { RobotProfile } from '@/lib/robots/profile';
import { HelpTile } from './HelpTile';

/**
 * Watch how to pass (the maintainer's ask of 2026-12-17; src/lib/learn/watch.ts): under a level's
 * goal, the level's own robot on its own mat, small, driving the level's solution in a loop, so a
 * child who finds the written goal hard sees what passing looks like. It shows the robot only:
 * never the blocks or the Python, here, in the page or in what a screen reader says. A fixed view
 * of the whole mat, which cannot be turned or zoomed: a picture, not a second place to work.
 *
 * Shut, it is a button; the page decides which shows (`watchUnderGoal`), and keeps the choice.
 */
export const WatchToPass = memo(function WatchToPass({
  level,
  course,
  ready,
  open,
  onOpen,
  tile = false,
  holdStill,
  versions,
  firstVersion,
}: {
  level: Level;
  course: CourseRobotState;
  /** The page's own blocks (and 3D view) have loaded: the solution may be run now. */
  ready: boolean;
  /** The panel is shown; else its button. */
  open: boolean;
  /** The child shows the panel (its button), or puts it away. */
  onOpen: (open: boolean) => void;
  /** One of the level's help tiles (./HelpTile.tsx), its panel under them. */
  tile?: boolean;
  /** The child's own run is playing in the level's view: the panel holds still meanwhile. */
  holdStill: boolean;
  /** How many versions the level's mat has, and the first one's name as the page says it. */
  versions: number;
  firstVersion: string;
}) {
  const words = useWords();
  // Shown by its button (not by a run that failed, nor as it was left): it plays at once.
  const [pressed, setPressed] = useState(false);
  const shut = () => {
    setPressed(false);
    onOpen(false);
  };
  const button = tile && (
    <HelpTile
      icon="eye"
      word={words('help.watch')}
      name={words('watch.title')}
      tone="watch"
      expanded={open}
      onPress={() => {
        if (open) return shut();
        setPressed(true);
        onOpen(true);
      }}
      testId="learn-watch-open"
    />
  );
  if (!open) {
    if (button) return button;
    return (
      <button
        type="button"
        className="button button-small learn-watch-open"
        onClick={() => {
          setPressed(true);
          onOpen(true);
        }}
        data-testid="learn-watch-open"
      >
        <Icon name="eye" /> {words('watch.title')}
      </button>
    );
  }
  return (
    <>
      {button}
      <OpenWatch
        level={level}
        course={course}
        ready={ready}
        pressed={pressed}
        holdStill={holdStill}
        onClose={shut}
        versions={versions > 1 ? { count: versions, first: firstVersion } : null}
      />
    </>
  );
});

/**
 * The panel while it is shown: made anew each time it opens, so it plays from the start, and its
 * 3D view is let go of when it is put away.
 */
function OpenWatch({
  level,
  course,
  ready,
  pressed,
  holdStill,
  onClose,
  versions,
}: {
  level: Level;
  course: CourseRobotState;
  ready: boolean;
  pressed: boolean;
  holdStill: boolean;
  onClose: () => void;
  versions: { readonly count: number; readonly first: string } | null;
}) {
  const box = useRef<HTMLElement>(null);
  const { shown, seen } = useOnScreen(box);
  const pageShown = usePageShown();
  const lessMotion = useLessMotion();
  // Worked out once the page has loaded and the panel has been on screen.
  const state = usePassRun(level, course, ready && seen);
  // Paused by its button. Until it is pressed: playing, or, when the device asks for less motion,
  // waiting for Play (which plays it once, to the end), unless the child pressed Watch how to pass.
  const [paused, setPaused] = useState<boolean | null>(pressed ? false : null);
  const [atEnd, setAtEnd] = useState(false);
  const stopped = paused ?? lessMotion;
  const run = state.status === 'ready' ? state.run : null;
  const playing = run !== null && !stopped && shown && pageShown && !holdStill;
  const onEnded = useCallback(() => {
    setAtEnd(true);
    setPaused(true);
  }, []);
  const { time, restart } = usePassLoop(run?.timeMs ?? null, playing, lessMotion, onEnded);
  const toggle = () => {
    if (!stopped) {
      setPaused(true);
      return;
    }
    if (atEnd) {
      restart();
      setAtEnd(false);
    }
    setPaused(false);
  };
  const robot = course.status === 'ready' ? course : null;
  return (
    <WatchPanel
      state={state}
      level={level}
      robot={robot?.robot ?? null}
      table={robot?.table ?? null}
      time={time}
      playing={!stopped}
      holding={holdStill}
      onToggle={toggle}
      onClose={onClose}
      versions={versions}
      boxRef={box}
    />
  );
}

/**
 * The panel as it is drawn, given the run's playback only (`PassRun`): its words, the small view
 * and its buttons. Kept apart so a test can draw it and see what reaches the page.
 */
export function WatchPanel({
  state,
  level,
  robot,
  table,
  time,
  playing,
  holding = false,
  onToggle,
  onClose,
  versions,
  boxRef,
}: {
  state: PassRunState;
  level: Level;
  robot: RobotProfile | null;
  table: BoxTable | null;
  time: number;
  /** Playing, or would be when on screen: the button says Pause. */
  playing: boolean;
  /** Held still while the child's own run plays. */
  holding?: boolean;
  onToggle: () => void;
  onClose: () => void;
  versions: { readonly count: number; readonly first: string } | null;
  boxRef?: Ref<HTMLElement>;
}) {
  const words = useWords();
  // It could not be run here, or did not pass: nothing to watch.
  if (state.status === 'none') return null;
  const run = state.status === 'ready' ? state.run : null;
  return (
    <section
      ref={boxRef}
      className="learn-watch"
      aria-labelledby="learn-watch-title"
      data-testid="learn-watch"
      data-status={state.status}
      data-playing={playing && run !== null ? 'true' : 'false'}
      data-holding={holding ? 'true' : 'false'}
      data-time={Math.round(time)}
      data-length={run?.timeMs}
    >
      <div className="learn-watch-head">
        <h2 id="learn-watch-title" className="learn-watch-title">
          {words('watch.title')}
        </h2>
        <button
          type="button"
          className="button button-small"
          onClick={onToggle}
          disabled={run === null}
          data-testid="learn-watch-toggle"
        >
          <Icon name={playing ? 'pause' : 'play'} />{' '}
          {playing ? words('watch.pause') : words('watch.play')}
        </button>
        <button
          type="button"
          className="button button-small learn-watch-close"
          onClick={onClose}
          title={words('cert.close')}
          data-testid="learn-watch-close"
        >
          <span aria-hidden="true">×</span>
          <span className="visually-hidden">{words('watch.close')}</span>
        </button>
      </div>
      <div className="learn-watch-view">
        {run && robot ? (
          <PassView
            level={level}
            robot={robot}
            table={table}
            run={run}
            time={time}
            playing={playing && !holding}
            label={words('watch.view')}
          />
        ) : (
          <p className="learn-watch-wait">{words('watch.getting')}</p>
        )}
      </div>
      {versions && versions.count > 1 && (
        <p className="learn-watch-note" data-testid="learn-watch-version">
          {words('watch.version', { n: versions.count, name: versions.first })}
        </p>
      )}
    </section>
  );
}

/** The small 3D view: the run view of the level page (src/lib/ldraw/view3d.ts), whole mat. */
function PassView({
  level,
  robot,
  table,
  run,
  time,
  playing,
  label,
}: {
  level: Level;
  robot: RobotProfile;
  table: BoxTable | null;
  run: PassRun;
  time: number;
  playing: boolean;
  label: string;
}) {
  const words = useWords();
  const trial = useMemo(() => passTrial(level), [level]);
  const mat = useMemo(() => levelMat(level, robot.id, trial), [level, robot, trial]);
  /** The names written on the mat, in the language shown; `undefined` until they are known. */
  const names = useMatNames();
  const look = useMemo(() => passLook(level, trial, names ?? null), [level, trial, names]);
  // The flags to pass fade as the robot visits them, as on the level's own view (by the check's
  // rule, from where the robots were: src/lib/learn/check.ts), and come back as the loop starts
  // again. Silent: no chime here.
  const visits = useMemo(
    () => (look.flags ? visitsOf(trial, [run.robot, ...run.partners]) : null),
    [look, trial, run],
  );
  const lessMotion = useLessMotion();
  const visited = useMemo(
    () => (visits ? visitFades(visits, time, playing && !lessMotion) : null),
    [visits, time, playing, lessMotion],
  );
  // The mat's picture for the floor, at 1 px/mm: plenty for a small view, a quarter of the
  // memory of the level page's. `undefined` while it is made, `null` if it could not be.
  const [picture, setPicture] = useState<ImageBitmap | null | undefined>(undefined);
  useEffect(() => {
    if (names === undefined) return;
    let live = true;
    let made: ImageBitmap | null = null;
    createImageBitmap(sceneCanvas(trial.scene, 1, { names, grid: GRID_LINE_SEEN })).then(
      (bitmap) => {
        if (!live) {
          bitmap.close();
          return;
        }
        made = bitmap;
        setPicture(bitmap);
      },
      () => {
        if (live) setPicture(null);
      },
    );
    return () => {
      live = false;
      // The view copied it into its own texture when it was made.
      made?.close();
    };
  }, [trial, names]);
  // Fewer pixels on a phone, and a smaller shadow map: a small view, drawn many times a second.
  const [drawing] = useState(() => ({ pixelRatio: smallViewPixelRatio(), shadowMapPx: 1024 }));
  const { canvasRef, canvasKey, state } = useRunView3d(
    picture !== undefined,
    run.robot,
    mat,
    robot,
    picture ?? null,
    robot.model ? table : null,
    time,
    look,
    'whole',
    null,
    run.partners,
    0,
    visited,
    drawing,
  );
  return (
    <>
      <canvas
        key={canvasKey}
        ref={canvasRef}
        className="learn-watch-canvas"
        role="img"
        aria-label={label}
        data-view={state.status}
      />
      <HubFaces runs={[run.robot, ...run.partners]} time={time} quiet />
      {state.status === 'error' && (
        <p className="learn-watch-wait" role="alert" data-why={state.why}>
          {sayPhrase(words, state.said)}
        </p>
      )}
    </>
  );
}
