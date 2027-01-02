'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { visitFades, type Visit } from '@/lib/learn/check';
import type { NoFilm } from '@/lib/film/encode';
import type { FilmEnd } from '@/lib/film/paint';
import { FILM } from '@/lib/film/plan';
import type { Mat } from '@/lib/mats/mat';
import type { RobotProfile } from '@/lib/robots/profile';
import type { SimResult } from '@/lib/sim/runner';
import { useRunView3d, type LearnView, type RunDrawing } from './useRunView3d';

/** A run that can become a film (ADR 0062): what the page's own view of it is drawn from. */
export interface FilmRun {
  readonly result: SimResult;
  /** A team's other robots' runs. */
  readonly partners: readonly SimResult[];
  readonly mat: Mat;
  readonly robot: RobotProfile;
  readonly picture: ImageBitmap | null;
  readonly learn: LearnView;
  /** When the run visited each flag, or `null`. */
  readonly visits: readonly Visit[] | null;
  /** How long it took, ms. */
  readonly runMs: number;
}

let asked: Promise<void> | null = null;
/** `undefined` until the browser has said. */
let why: NoFilm | null | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  asked ??= import('@/lib/film/encode')
    .then(({ whyNoFilm }) => whyNoFilm())
    .then((answer) => {
      why = answer;
      for (const each of [...listeners]) each();
    })
    // Its code did not come: asked again with the next button.
    .catch(() => {
      asked = null;
    });
  return () => listeners.delete(listener);
}

/** Why no film can be made here; `null`: one can, or the browser has not said yet. */
export const useNoFilm = (): NoFilm | null =>
  useSyncExternalStore(
    subscribe,
    () => why ?? null,
    () => null,
  );

/** The run's view for a film: as sharp as the film is, whatever the screen, and never judged slow. */
const DRAWING: RunDrawing = { shadowMapPx: 1024, untimed: true };

/**
 * Makes the film as soon as its own view of the run is ready: a second view, out of sight, in 3D
 * where the page is in 3D. `onMade` gets the file; going away stops it.
 */
export function useFilm(run: FilmRun, end: FilmEnd, onMade: (film: Blob) => void) {
  const view = useRunView3d(
    true,
    run.result,
    run.mat,
    run.robot,
    run.picture,
    null,
    0,
    run.learn,
    'film',
    null,
    run.partners,
    0,
    null,
    DRAWING,
  );
  /** Where the film's pictures are put together, for the page to show. */
  const shown = useRef<HTMLCanvasElement>(null);
  const [share, setShare] = useState(0);
  const [failed, setFailed] = useState(false);
  const made = useRef(onMade);
  useEffect(() => {
    made.current = onMade;
  }, [onMade]);
  const { canvasRef, drawAt, allDrawn, robotBox } = view;
  const ready = view.state.status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const stopper = new AbortController();
    (async () => {
      const [{ makeFilm }] = await Promise.all([import('@/lib/film/make'), allDrawn()]);
      if (stopper.signal.aborted || !shown.current) return;
      const film = await makeFilm({
        canvas: shown.current,
        runMs: run.runMs,
        drawRun: (runMs) => {
          drawAt(runMs, run.visits && visitFades(run.visits, runMs, true));
          return canvasRef.current!;
        },
        end,
        robot: () => {
          const box = robotBox(run.runMs);
          const times = FILM.width / (canvasRef.current?.clientWidth || FILM.width);
          return (
            box && {
              left: box.left * times,
              right: box.right * times,
              top: box.top * times,
              bottom: box.bottom * times,
            }
          );
        },
        onDone: setShare,
        signal: stopper.signal,
      });
      if (film) made.current(film);
    })().catch((error: unknown) => {
      if (stopper.signal.aborted) return;
      console.error('The film could not be made.', error);
      setFailed(true);
    });
    return () => stopper.abort();
  }, [ready, run, end, canvasRef, drawAt, allDrawn, robotBox]);
  return {
    viewRef: canvasRef,
    viewKey: view.canvasKey,
    shown,
    /** How much is done, 0 to 1. */
    share,
    failed: failed || view.state.status === 'error',
  };
}
