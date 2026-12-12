'use client';

import type { ReactNode } from 'react';
import { useLdrawBoxes } from '@/hooks/useLdrawBoxes';
import { useRunView3d } from '@/hooks/useRunView3d';
import type { CameraView, Measured, Prop, RulerSnap } from '@/lib/ldraw/view3d';
import type { Mat } from '@/lib/mats/mat';
import type { RobotProfile } from '@/lib/robots/profile';
import type { SimResult } from '@/lib/sim/runner';
import { useWords } from '@/hooks/useLocale';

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
  overlay,
}: {
  result: SimResult;
  mat: Mat;
  robot: RobotProfile;
  picture: ImageBitmap | null;
  time: number;
  /** A Learn level's view (ADR 0022): the whole mat, its parcels' colours and its town. */
  learn?: {
    readonly colours: Readonly<Record<string, number>>;
    readonly props: readonly Prop[];
    readonly snaps: readonly RulerSnap[];
  };
  /** Where a Learn level's view looks from. */
  cameraView?: CameraView;
  /** Counts the presses of the view buttons: pressing the chosen one again puts the camera back. */
  cameraAsked?: number;
  /** The ruler: told what it measures; absent or `null` when it is off. */
  onMeasure?: ((measured: Measured | null) => void) | null;
  /** A team's other robots' runs (ADR 0026): robot B beside robot A, each with its ring. */
  partners?: readonly SimResult[];
  /** Shown over the view: a Learn level's Success or Try again. */
  overlay?: ReactNode;
}) {
  const words = useWords();
  // The parts' sizes are loaded only here, and only for a robot made from a LEGO model.
  const boxes = useLdrawBoxes();
  const table = !robot.model
    ? null
    : boxes.status === 'ready'
      ? boxes.table
      : boxes.status === 'error'
        ? null
        : undefined;
  const { canvasRef, state } = useRunView3d(
    true,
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
  );
  return (
    <div className="mat-view mat-view-3d" data-testid="mat-3d" data-status={state.status}>
      <canvas ref={canvasRef} className="mat-3d-canvas" aria-label="The run in 3D" />
      {(state.status === 'loading' || state.status === 'off') && (
        <p className="mat-3d-note">Drawing the run in 3D…</p>
      )}
      {state.status === 'error' && (
        <p className="mat-3d-note notice notice-error" role="alert">
          {state.message}
        </p>
      )}
      {state.status === 'ready' && !state.model && (
        <p className="mat-3d-note" data-testid="mat-3d-box">
          {robot.model
            ? 'The robot’s LEGO model could not be drawn, so it is a box here.'
            : 'The robot has no LEGO model, so it is a box here: make it from a model on the Robots page.'}
        </p>
      )}
      <span className="mat-3d-hint">{words('view.dragHint')}</span>
      {overlay}
    </div>
  );
}
