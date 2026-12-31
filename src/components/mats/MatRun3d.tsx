'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { HubFaces } from '@/components/HubFace';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { useLdrawBoxes } from '@/hooks/useLdrawBoxes';
import { drawnModels } from '@/hooks/useModelView3d';
import { useRunView3d, type LearnView } from '@/hooks/useRunView3d';
import { signSide } from '@/lib/ldraw/sign-side';
import type { ViewTag } from '@/lib/ldraw/tag-places';
import type { CameraView, Measured } from '@/lib/ldraw/view3d';
import type { Mat } from '@/lib/mats/mat';
import type { RobotProfile } from '@/lib/robots/profile';
import type { SimResult } from '@/lib/sim/runner';
import type { FlatWhy } from '@/hooks/useFlatView';
import { useWords } from '@/hooks/useLocale';
import { sayPhrase } from '@/lib/i18n/phrase';
import type { WordKey } from '@/lib/i18n/words';

/** Why a Learn level is seen from above (ADR 0054, D4). */
const FLAT_WORDS: Readonly<Record<FlatWhy, WordKey>> = {
  'no-webgl': 'view.flat.no3d',
  slow: 'view.flat.slow',
  failed: 'view.flat.failed',
};

/**
 * A picture of what is coming, where it will be (ADR 0056): a level's own from the map, 4 KB, there
 * long before the robot's parts and what draws them. For the eye only.
 */
export function FirstPicture({ src, gone = false }: { src: string; gone?: boolean }) {
  return (
    <Image
      src={src}
      width={400}
      height={250}
      alt=""
      loading="eager"
      className="mat-3d-first"
      data-gone={gone}
    />
  );
}

/**
 * A run on the mat in 3D (ADR 0020, step 13b), in place of the view from above while it is
 * chosen: the mat, its walls and objects, and the robot as its LEGO model (or a box).
 */
export function MatRun3d({
  result,
  mat,
  robot,
  picture,
  time,
  learn,
  cameraView,
  cameraAsked,
  onMeasure,
  partners,
  visited,
  overlay,
  stepping = false,
  waiting = false,
  tags,
  first,
  onDrawn,
}: {
  result: SimResult;
  mat: Mat;
  robot: RobotProfile;
  picture: ImageBitmap | null;
  time: number;
  /** A Learn level's view (ADR 0022): the whole mat, its parcels' colours and its town. */
  learn?: LearnView;
  /** Where a Learn level's view looks from. */
  cameraView?: CameraView;
  /** Counts the presses of the view buttons: pressing the chosen one again puts the camera back. */
  cameraAsked?: number;
  /** The ruler: told what it measures; absent or `null` when it is off. */
  onMeasure?: ((measured: Measured | null) => void) | null;
  /** A team's other robots' runs (ADR 0026): robot B beside robot A, each with its ring. */
  partners?: readonly SimResult[];
  /** How faded each of `learn.flags` is now, 0 to 1: the flags the run has visited. */
  visited?: readonly number[] | null;
  /** Shown over the view: a Learn level's Success or Try again. */
  overlay?: ReactNode;
  /** Going through the run step by step: the program is still at work at every step. */
  stepping?: boolean;
  /** Not drawn yet: something that matters more comes first (a Learn level's blocks). */
  waiting?: boolean;
  /** Words over things on the mat: the colours' names, when they are switched on. */
  tags?: readonly ViewTag[] | undefined;
  /** A picture to show until the view is drawn for the first time. */
  first?: string;
  /** Told once the view is drawn for the first time, or cannot be. */
  onDrawn?: () => void;
}) {
  const words = useWords();
  // The parts' sizes are loaded only here, and only for a robot made from a LEGO model that did not
  // come packed (the Learn course's did).
  const sized = robot.model !== null && !drawnModels.has(robot.model);
  const boxes = useLdrawBoxes(sized);
  const table = !sized
    ? null
    : boxes.status === 'ready'
      ? boxes.table
      : boxes.status === 'error'
        ? null
        : undefined;
  const { canvasRef, canvasKey, state, robotBox, again3d } = useRunView3d(
    !waiting,
    result,
    mat,
    robot,
    picture,
    table,
    time,
    learn,
    cameraView,
    onMeasure ?? null,
    partners,
    cameraAsked,
    visited ?? null,
    undefined,
    stepping,
    tags,
  );
  // Not again when another version of the mat is drawn: the picture is of the first one.
  const [came, setCame] = useState(false);
  if (!came && (state.status === 'ready' || state.status === 'error')) setCame(true);
  useEffect(() => {
    if (came) onDrawn?.();
  }, [came, onDrawn]);
  // A sign goes where the robot is not, chosen once as it comes: it stays put while the view turns.
  const placeSign = useCallback(
    (holder: HTMLDivElement | null) => {
      const sign = holder?.firstElementChild;
      const view = holder?.parentElement;
      if (!(sign instanceof HTMLElement) || !view) return;
      const hub = view.querySelector<HTMLElement>('.hub-faces');
      holder.dataset.side = signSide(
        { width: view.clientWidth, height: view.clientHeight },
        { width: sign.offsetWidth, height: sign.offsetHeight },
        robotBox(),
        hub && {
          left: hub.offsetLeft,
          right: hub.offsetLeft + hub.offsetWidth,
          top: hub.offsetTop,
          bottom: hub.offsetTop + hub.offsetHeight,
        },
      );
    },
    [robotBox],
  );
  const flat = state.status === 'ready' ? state.flat : null;
  // The flags shown visited, for the end-to-end checks (scripts/e2e/learn_visited_flags.py).
  const visitedIds = (learn?.flags?.zones ?? [])
    .filter((_, i) => (visited?.[i] ?? 0) > 0)
    .map((zone) => zone.id)
    .join(' ');
  return (
    <div
      className="mat-view mat-view-3d"
      data-testid="mat-3d"
      data-status={state.status}
      data-visited={learn?.flags ? visitedIds : undefined}
      data-flat={flat ?? undefined}
    >
      <canvas
        key={canvasKey}
        ref={canvasRef}
        className="mat-3d-canvas"
        aria-label={words(flat ? 'view.flat.label' : 'matrun.3d.label')}
      />
      {first && <FirstPicture src={first} gone={came} />}
      {(state.status === 'loading' || state.status === 'off') && (
        <p className="mat-3d-note">{words('matrun.3d.drawing')}</p>
      )}
      {state.status === 'error' && (
        <p className="mat-3d-note notice notice-error" role="alert" data-why={state.why}>
          {sayPhrase(words, state.said)}
        </p>
      )}
      {state.status === 'ready' && !state.model && !flat && (
        <p className="mat-3d-note" data-testid="mat-3d-box">
          {robot.model ? words('matrun.3d.modelFailed') : words('matrun.3d.noModel')}
        </p>
      )}
      {flat ? (
        <span className="mat-3d-hint mat-flat-hint" data-testid="mat-flat">
          {words(FLAT_WORDS[flat])}
          {flat !== 'no-webgl' && (
            <button
              type="button"
              className={`button button-small ${tonedClass('solid')}`}
              onClick={again3d}
              data-testid="mat-flat-3d"
            >
              <ButtonPicture name="solid" />
              3D
            </button>
          )}
        </span>
      ) : (
        <span className="mat-3d-hint">{words('view.dragHint')}</span>
      )}
      <HubFaces runs={[result, ...(partners ?? [])]} time={time} running={stepping} />
      {overlay && (
        <div className="mat-3d-sign" ref={placeSign}>
          {overlay}
        </div>
      )}
    </div>
  );
}
