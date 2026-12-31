'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LDCONFIG_URL,
  SHAPES_FOLDER_URL,
  SHAPES_URL,
  packModel,
  readShapeLibrary,
  type PackedModel,
  type ShapeLibrary,
} from '@/lib/ldraw/pack';
import type { BoxTable } from '@/lib/ldraw/parts';
import { partTag, type ModelRobot } from '@/lib/ldraw/robot-from-model';
import type { ModelView, Outline, TurnedPart } from '@/lib/ldraw/view3d';
import { view3dFailure, type View3dFailure } from '@/lib/ldraw/view-error';
import type { RobotModel } from '@/lib/robots/profile';

/**
 * The 3D view of a LEGO model in the model dialog (ADR 0017, step 10a-2): packs the model with
 * the LDraw shapes this site serves, loads three.js (./../lib/ldraw/view3d.ts) and draws it; turning
 * the front round only moves it. The shapes are fetched once per visit.
 */

let shapesLoaded: Promise<ShapeLibrary> | null = null;
/** The LDraw shapes' list this site serves, fetched once per visit (also for a run in 3D). */
export function loadShapes(): Promise<ShapeLibrary> {
  shapesLoaded ??= fetch(SHAPES_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<unknown>;
    })
    .then((data) => {
      const shapes = readShapeLibrary(data);
      if (!shapes) throw new Error('not a list of LEGO® shapes');
      return shapes;
    })
    .catch((error: unknown) => {
      shapesLoaded = null;
      throw error;
    });
  return shapesLoaded;
}

const files = new Map<string, Promise<string>>();
/** One LDraw shape file, fetched once per visit. */
export function fetchShape(path: string): Promise<string> {
  let text = files.get(path);
  if (!text) {
    text = fetch(`${SHAPES_FOLDER_URL}${path}`).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    });
    text.catch(() => files.delete(path));
    files.set(path, text);
  }
  return text;
}

/** A robot's LEGO model ready to draw: packed, the ROBOT frame it stands in, and its drive wheels. */
export interface DrawnModel {
  readonly packed: string;
  readonly frame: ModelRobot['frame'];
  readonly turning: ModelRobot['turning'];
}

/**
 * The models that came already packed, with their robot: the Learn course's
 * (src/lib/learn/robot-pack.ts), put here by useLearn.ts as it loads one. A run's 3D view draws
 * such a robot as it is, and any other after packing its model here, file by file.
 */
export const drawnModels = new WeakMap<RobotModel, DrawnModel>();

export type ModelView3dState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly packed: PackedModel }
  // Why it failed; the page says it in the site's language (src/components/robots/ModelView3d.tsx).
  | View3dFailure;

export function useModelView3d(
  file: { readonly fileName: string; readonly text: string } | null,
  found: ModelRobot | null,
  boxes: BoxTable | null,
  /** Moving parts turned for "try it" (ADR 0020, 13c). */
  turn: readonly TurnedPart[] = [],
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<ModelView | null>(null);
  const [state, setState] = useState<ModelView3dState>({ status: 'loading' });
  const shown = found !== null;

  useEffect(() => {
    const canvas = canvasRef.current;
    const labels = labelsRef.current;
    if (!file || !boxes || !canvas || !labels) return;
    let live = true;
    let view: ModelView | null = null;
    setState({ status: 'loading' });
    (async () => {
      const [shapes, { createModelView }] = await Promise.all([
        loadShapes(),
        import('@/lib/ldraw/view3d'),
      ]);
      const packed = await packModel(file.text, file.fileName, shapes, boxes, fetchShape);
      if (!live) return;
      view = await createModelView(canvas, labels, packed.text, LDCONFIG_URL, () => live);
      if (!live) {
        view.dispose();
        return;
      }
      viewRef.current = view;
      setState({ status: 'ready', packed });
    })().catch((error: unknown) => {
      if (live) setState(view3dFailure(error, 'model'));
    });
    return () => {
      live = false;
      view?.dispose();
      viewRef.current = null;
    };
  }, [file, boxes, shown]);

  const outlines = useMemo<Outline[]>(
    () =>
      found
        ? found.parts.flatMap((part) =>
            part.ref
              ? [
                  {
                    tag: partTag(found, part.ref.list, part.ref.index),
                    kind: part.ref.list === 'motors' ? ('motor' as const) : ('sensor' as const),
                    corners: part.corners,
                  },
                ]
              : [],
          )
        : [],
    [found],
  );

  useEffect(() => {
    if (state.status === 'ready' && found) viewRef.current?.place(found.frame, outlines);
  }, [state, found, outlines]);

  const turnKey = JSON.stringify(turn);
  useEffect(() => {
    if (state.status === 'ready') viewRef.current?.turn(JSON.parse(turnKey) as TurnedPart[]);
  }, [state, turnKey]);

  /** Puts the camera back where the view starts (src/lib/ldraw/model-camera.ts). */
  const resetView = useCallback(() => viewRef.current?.reset(), []);

  return { canvasRef, labelsRef, state, resetView };
}
