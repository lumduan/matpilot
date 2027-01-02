'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readLdraw } from '@/lib/ldraw/model';
import { LDCONFIG_URL, packModel } from '@/lib/ldraw/pack';
import type { BoxTable } from '@/lib/ldraw/parts';
import { robotFromModel } from '@/lib/ldraw/robot-from-model';
import type { ViewTag } from '@/lib/ldraw/tag-places';
import type {
  CameraView,
  MatOverlay,
  Measured,
  Prop,
  RulerSnap,
  RunView,
  RunViewSetup,
} from '@/lib/ldraw/view3d';
import { watchGraphics } from '@/lib/ldraw/graphics-lost';
import {
  GraphicsLostError,
  NoWebGlError,
  view3dFailure,
  type View3dFailure,
} from '@/lib/ldraw/view-error';
import type { Scene, Zone } from '@/lib/learn/scene';
import { dustPicture } from '@/lib/learn/dust-picture';
import { paperTiles } from '@/lib/learn/paper-picture';
import { visitedPicture } from '@/lib/learn/scene-picture';
import type { LabelTexts } from '@/lib/learn/texts';
import { cleaningOf } from '@/lib/learn/tiles';
import { areasPicture } from '@/lib/mats/areas-picture';
import { solidColours, solidsOfMat, type AreaKind, type Mat } from '@/lib/mats/mat';
import type { RobotModel, RobotProfile } from '@/lib/robots/profile';
import { footprint } from '@/lib/robots/shape';
import type { Frame } from '@/lib/sim/engine';
import { hubAt } from '@/lib/sim/hub-lights';
import { ghostAt, navTrace } from '@/lib/sim/nav-trace';
import type { SimResult } from '@/lib/sim/runner';
import { wheelsAt } from '@/lib/sim/wheels';
import { slowLine } from '@/lib/slow-line';
import { drawnModels, fetchShape, loadShapes, type DrawnModel } from './useModelView3d';
import { paperNow, useDrawing } from './useDrawing';
import { useWords } from './useLocale';
import { ask3d, goFlat, slowJudge, useFlatWhy, type FlatWhy } from './useFlatView';
import { poseAt } from './useMatRun';

/**
 * A run on the mat in 3D (ADR 0020, step 13b): three.js is loaded when 3D is chosen, the robot's
 * LEGO model (when it has one) is packed with the shapes this site serves, and the view follows
 * the playhead.
 */

/** No other robots: one robot on the mat. */
const NO_PARTNERS: readonly SimResult[] = [];

/** No words over the mat. */
const NO_TAGS: readonly ViewTag[] = [];
/** How often a view whose graphics the device took is made anew before a level is drawn flat. */
const NEW_CANVASES = 2;

/** A Learn level's view (ADR 0022): the whole mat, its parcels' colours and its town. */
export interface LearnView {
  readonly colours: Readonly<Record<string, number>>;
  readonly props: readonly Prop[];
  readonly snaps: readonly RulerSnap[];
  /**
   * The zones its "visit" goals name (src/lib/learn/check.ts `visitZones`), on this mat: each is
   * faded and ticked as the run visits it (`visited`).
   */
  readonly flags?: {
    readonly scene: Scene;
    readonly zones: readonly Zone[];
    /** The names on the mat in the language shown, as its picture has them; `null` in English. */
    readonly names: LabelTexts | null;
  };
  /** A mat with a floor of tiles to clean (project 6): dusty until the robot has been there. */
  readonly floor?: Scene;
  /** The mat is paper (ADR 0059): the robot leaves a line, over the dots of a picture to try. */
  readonly paper?: true;
}

/** How finely a run's view is drawn. */
export interface RunDrawing extends Pick<RunViewSetup, 'pixelRatio' | 'shadowMapPx'> {
  /** It never makes the page draw flat for being slow: it is busy with something else (a film). */
  readonly untimed?: true;
}

/** Each flag's faded picture, laid over it; none where the browser cannot draw them. */
function flagOverlays(flags: LearnView['flags']): MatOverlay[] {
  if (!flags) return [];
  try {
    return flags.zones.map((zone) => ({
      xMm: zone.xMm,
      yMm: zone.yMm,
      widthMm: zone.widthMm,
      heightMm: zone.heightMm,
      picture: visitedPicture(flags.scene, zone, flags.names),
    }));
  } catch {
    return [];
  }
}

/** The dust on the floor as the run cleans it, painted for the time `now` gives; none likewise. */
function dustOverlay(
  scene: Scene | undefined,
  frames: readonly Frame[],
  now: () => number,
): MatOverlay[] {
  const cleaning = scene ? cleaningOf(scene, frames) : null;
  if (!cleaning) return [];
  try {
    const { floor } = cleaning;
    const dust = dustPicture(cleaning);
    return [
      {
        xMm: floor.xMm,
        yMm: floor.yMm,
        widthMm: floor.columns * floor.sizeMm,
        heightMm: floor.rows * floor.sizeMm,
        picture: dust.canvas,
        repaint: () => dust.paint(now()),
      },
    ];
  } catch {
    return [];
  }
}

/** The line the robot draws, and the dots to follow; none likewise. */
function paperOverlays(mat: Mat, frames: readonly Frame[], now: () => number): MatOverlay[] {
  try {
    return paperTiles(mat, frames, now, paperNow);
  } catch {
    return [];
  }
}

/** The areas drawn on a made mat, with their colours and names; none likewise. */
function areaOverlay(mat: Mat, kindName: (kind: AreaKind) => string): MatOverlay[] {
  try {
    const picture = areasPicture(mat, kindName);
    return picture
      ? [{ xMm: 0, yMm: 0, widthMm: mat.widthMm, heightMm: mat.heightMm, picture }]
      : [];
  } catch {
    return [];
  }
}

export type RunView3dState =
  | { readonly status: 'off' }
  | { readonly status: 'loading' }
  // `flat`: drawn from straight above in place of 3D, and why (src/lib/ldraw/flat-view.ts).
  | { readonly status: 'ready'; readonly model: boolean; readonly flat: FlatWhy | null }
  // Why it failed; the page says it in the site's language (src/components/mats/MatRun3d.tsx).
  | View3dFailure;

/** The moving parts' angles in the last frame at or before `t`, ms. */
function partsAt(frames: readonly Frame[], t: number) {
  let low = 0;
  let high = frames.length - 1;
  if (high < 0) return null;
  if (t >= frames[high]!.t) return frames[high]!.parts ?? null;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle;
  }
  return frames[low]!.parts ?? null;
}

/** The objects' poses in the last frame at or before `t`, ms. */
function objectsAt(frames: readonly Frame[], t: number) {
  let low = 0;
  let high = frames.length - 1;
  if (high < 0) return null;
  if (t >= frames[high]!.t) return frames[high]!.objects ?? null;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (frames[middle]!.t <= t) low = middle;
    else high = middle;
  }
  return frames[low]!.objects ?? null;
}

/**
 * Loads what draws a run as the page opens, not only once its robot has loaded. On a slow line only
 * once `ready`: what the page needs first would come later for it (ADR 0056).
 */
export function useRunViewSoon(ready = true) {
  useEffect(() => {
    if (!ready && slowLine()) return;
    import('@/lib/ldraw/view3d')
      .then(({ loadRunParts }) => loadRunParts())
      .catch(() => {
        // The view asks for them again, and says so when they do not come.
      });
  }, [ready]);
}

/** The robot's model ready to draw: as it came, or packed here; `null` when it cannot be. */
async function drawnModel(
  model: RobotModel,
  boxes: BoxTable | null | undefined,
): Promise<DrawnModel | null> {
  const ready = drawnModels.get(model);
  if (ready) return ready;
  if (!boxes) return null;
  const read = readLdraw(model.text, model.fileName);
  if (!read.ok) return null;
  const found = robotFromModel(read.model, boxes, { turned: model.turned });
  if (!found.ok) return null;
  const shapes = await loadShapes();
  const { text } = await packModel(model.text, model.fileName, shapes, boxes, fetchShape);
  return { packed: text, frame: found.robot.frame, turning: found.robot.turning };
}

export function useRunView3d(
  on: boolean,
  result: SimResult | null,
  mat: Mat | null,
  robot: RobotProfile | null,
  picture: ImageBitmap | null,
  /**
   * The parts' sizes for its LEGO model; `undefined` while they load, `null`: none. A model that
   * came packed (`drawnModels`) needs none.
   */
  boxes: BoxTable | null | undefined,
  time: number,
  /** A Learn level's view (ADR 0022): the whole mat, its parcels' colours and its town. */
  learn?: LearnView,
  /** Where a Learn level's view looks from. */
  cameraView: CameraView = 'whole',
  /** The ruler (a Learn level): told what it measures, or `null` when it is off. */
  onMeasure: ((measured: Measured | null) => void) | null = null,
  /** A team's other robots' runs (ADR 0026), drawn beside the robot; none for one robot. */
  partners: readonly SimResult[] = NO_PARTNERS,
  /**
   * Counts the presses of a Learn level's view buttons: a press on the view already chosen puts
   * the camera back where that view starts, after the child has turned and zoomed it.
   */
  cameraAsked = 0,
  /**
   * How faded each of `learn.flags` is at `time`, 0 to 1 (src/lib/learn/check.ts `visitFades`);
   * `null`: none is.
   */
  visited: readonly number[] | null = null,
  /** How finely it is drawn, when not as the page's own view is (a small view: Watch how to pass). */
  drawing?: RunDrawing,
  /** Going through the run step by step (ADR 0028): the program is still at work at every step. */
  stepping = false,
  /** Words over things on the mat: the colours' names, when they are switched on (ADR 0052). */
  tags: readonly ViewTag[] = NO_TAGS,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<RunView | null>(null);
  /**
   * The time the view shows, for the dust and the drawn line; and how many overlays it has: the
   * flags, which fade, and those shown all the time, the dust, the paper and a made mat's areas.
   */
  const drawnTime = useRef(time);
  const flagsDrawn = useRef(0);
  const steadyDrawn = useRef(0);
  const paperShown = useDrawing();
  const words = useWords();
  const sayNow = useRef(words);
  useEffect(() => {
    sayNow.current = words;
  }, [words]);
  const [state, setState] = useState<RunView3dState>({ status: 'off' });
  // Only a Learn level is drawn flat: the Mats page has a view from above of its own.
  const flatWhy = useFlatWhy();
  const [failed, setFailed] = useState(false);
  const flat: FlatWhy | null = learn ? (flatWhy ?? (failed ? 'failed' : null)) : null;
  /** 3D again, on a slow device or after it failed. */
  const again3d = useCallback(() => {
    setFailed(false);
    ask3d();
  }, []);
  /** How many times the device took this view's graphics away for good. */
  const [gone, setGone] = useState(0);
  /** How many times a view could not begin until the device had given its graphics back. */
  const [givenBack, setGivenBack] = useState(0);
  const waitsForBoxes =
    boxes === undefined && Boolean(robot?.model && !drawnModels.has(robot.model));
  // Where the robot thought it was, when its program keeps track (ADR 0027, D5).
  const trace = useMemo(() => (result ? navTrace(result.events) : null), [result]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!on || !result || !mat || !robot || !canvas || waitsForBoxes) return;
    let live = true;
    let view: RunView | null = null;
    let stopWaiting: (() => void) | undefined;
    // A new canvas gets graphics of its own; a device that takes those too has none to give.
    const takenForGood = () => {
      if (gone < NEW_CANVASES) setGone(gone + 1);
      else if (learn) goFlat('no-webgl');
      else setState(view3dFailure(new NoWebGlError(), 'run'));
    };
    setState({ status: 'loading' });
    (async () => {
      const [make, model] = await Promise.all([
        flat
          ? Promise.all([import('@/lib/ldraw/flat-view'), import('@/lib/learn/robot-top')]).then(
              ([{ createFlatView }, { robotTop }]) =>
                (canvas: HTMLCanvasElement, setup: RunViewSetup) =>
                  createFlatView(canvas, setup, robotTop(robot.id)),
            )
          : import('@/lib/ldraw/view3d').then(({ createRunView }) => createRunView),
        (async () => {
          const drawn = robot.model ? await drawnModel(robot.model, boxes) : null;
          if (!drawn) return null;
          // The moving parts, in the order of the run's angles, each with its axis.
          const moving = (result.physics?.moving ?? []).map((part) => ({
            name: part.name,
            axis:
              robot.model?.moving?.find(
                (each) => each.submodel.trim().toLowerCase() === part.name.trim().toLowerCase(),
              )?.axis ?? ('y' as const),
          }));
          return { ...drawn, moving };
        })().catch(() => null),
      ]);
      if (!live) return;
      const flags = flagOverlays(learn?.flags);
      const dust = dustOverlay(learn?.floor, result.frames, () => drawnTime.current);
      flagsDrawn.current = flags.length;
      const areas = learn ? [] : areaOverlay(mat, (kind) => sayNow.current(`mats.kind.${kind}`));
      const paper = learn?.paper ? paperOverlays(mat, result.frames, () => drawnTime.current) : [];
      const steady = [...dust, ...paper, ...areas];
      steadyDrawn.current = steady.length;
      view = await make(canvas, {
        mat: { widthMm: mat.widthMm, heightMm: mat.heightMm, walls: mat.walls, picture },
        robot: {
          model,
          outline: footprint(robot),
          heightMm: robot.body.heightMm,
          wheels: {
            diameterMm: robot.wheels.diameterMm,
            widthMm: robot.wheels.widthMm,
            trackMm: robot.wheels.trackMm,
          },
        },
        solids: solidsOfMat(mat),
        pushable: result.physics?.pushable ?? [],
        ldconfigUrl: LDCONFIG_URL,
        focus: result.frames[0]?.pose ?? { xMm: mat.widthMm / 2, yMm: mat.heightMm / 2 },
        start: [result, ...partners].map((run) => run.frames[0]?.pose ?? null),
        ...(learn
          ? { colours: learn.colours, props: learn.props, snaps: learn.snaps, whole: true }
          : { colours: solidColours(mat) }),
        ...(partners.length > 0 ? { partners: partners.length } : {}),
        ...(trace ? { ghost: { marks: trace.fixes.map(({ xMm, yMm }) => ({ xMm, yMm })) } } : {}),
        ...(flags.length + steady.length > 0 ? { overlays: [...flags, ...steady] } : {}),
        ...(drawing?.pixelRatio ? { pixelRatio: drawing.pixelRatio } : {}),
        ...(drawing?.shadowMapPx ? { shadowMapPx: drawing.shadowMapPx } : {}),
        wanted: () => live,
        ...(learn && !flat && !drawing?.untimed ? { onTimed: slowJudge() } : {}),
        onGone: takenForGood,
      });
      if (!live) {
        view.dispose();
        return;
      }
      viewRef.current = view;
      // The effect below draws the playhead once the view is ready.
      setState({ status: 'ready', model: model !== null, flat });
    })().catch((error: unknown) => {
      if (!live) return;
      if (error instanceof GraphicsLostError) {
        // Run was pressed while the graphics were away: the view begins once they are back, or on a
        // new canvas when they stay away. The device can draw in 3D: it did a moment ago.
        const onBack = () => setGivenBack(givenBack + 1);
        stopWaiting = watchGraphics(canvas, { onBack, onGone: takenForGood }, true);
        return;
      }
      const failure = view3dFailure(error, 'run');
      if (!learn || flat) setState(failure);
      else if (failure.why === 'no-webgl') goFlat('no-webgl');
      else setFailed(true);
    });
    return () => {
      live = false;
      stopWaiting?.();
      view?.dispose();
      viewRef.current = null;
      setState({ status: 'off' });
    };
  }, [
    on,
    result,
    mat,
    robot,
    picture,
    boxes,
    waitsForBoxes,
    learn,
    partners,
    trace,
    drawing,
    flat,
    gone,
    givenBack,
  ]);

  // The camera of a Learn level's view, once the view is ready and each time the child picks a
  // view, the one already chosen too.
  useEffect(() => {
    if (state.status === 'ready') viewRef.current?.look(cameraView);
  }, [cameraView, cameraAsked, state]);

  // The ruler: on while `onMeasure` is given, on each new view too.
  const measure = useRef(onMeasure);
  useEffect(() => {
    measure.current = onMeasure;
  }, [onMeasure]);
  const measuring = onMeasure !== null;
  useEffect(() => {
    if (state.status !== 'ready') return;
    viewRef.current?.ruler(measuring ? (measured) => measure.current?.(measured) : null);
  }, [measuring, state]);

  // The words over the mat, on each new view too.
  useEffect(() => {
    if (state.status === 'ready') viewRef.current?.tags(tags);
  }, [tags, state]);

  /** Draws the run as it was at this time, each flag as faded as it says; nothing before the view is ready. */
  const drawAt = useCallback(
    (time: number, visited: readonly number[] | null) => {
      const view = viewRef.current;
      if (!view || !result) return;
      const pose = poseAt(result.frames, time);
      const hubOf = (run: SimResult) => (run.hub ? hubAt(run.hub, time, stepping) : null);
      const others = partners.flatMap((partner) => {
        const at = poseAt(partner.frames, time);
        if (!at) return [];
        const parts = partsAt(partner.frames, time);
        const wheels = wheelsAt(partner.frames, time);
        return [{ pose: at, parts, wheels, hub: hubOf(partner) }];
      });
      const ghost = trace
        ? {
            pose: ghostAt(trace, time),
            marks: trace.fixes.filter((fix) => fix.t <= time).length,
          }
        : null;
      if (pose) {
        drawnTime.current = time;
        // The flags by how far each is visited, then the dust and the paper, whose pictures
        // themselves change, and the areas.
        const flags = Array.from({ length: flagsDrawn.current }, (_, i) => visited?.[i] ?? 0);
        view.show(
          pose,
          objectsAt(result.frames, time),
          partsAt(result.frames, time),
          others,
          ghost,
          [...flags, ...Array.from({ length: steadyDrawn.current }, () => 1)],
          wheelsAt(result.frames, time),
          hubOf(result),
        );
      }
    },
    [result, partners, trace, stepping],
  );
  useEffect(() => {
    drawAt(time, visited);
    // `paperShown`: the line in another colour, or a picture to try, is drawn at once.
  }, [drawAt, time, state, visited, paperShown]);

  /** Once all the view draws the robot with has come: a film's first picture waits for it. */
  const allDrawn = useCallback(() => viewRef.current?.allDrawn?.() ?? Promise.resolve(), []);

  /**
   * Where the robot is in the view (../lib/ldraw/sign-side.ts), at `time` unless another is asked
   * for; `null` before it is drawn.
   */
  const robotBox = useCallback(
    (at: number = time) => {
      const pose = result && poseAt(result.frames, at);
      return (pose && viewRef.current?.robotBox(pose)) ?? null;
    },
    [result, time],
  );

  /**
   * A canvas drawn on in 3D cannot be drawn on flat, nor again once its graphics are gone: the page
   * makes a new one, by this key.
   */
  return {
    canvasRef,
    canvasKey: flat ? 'flat' : `3d-${gone}`,
    state,
    robotBox,
    again3d,
    drawAt,
    allDrawn,
  };
}
