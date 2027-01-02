/**
 * A run as a film (ADR 0062), drawn picture by picture from the run's own playback. The page stays
 * awake: it may answer a press between any two pictures. In the browser only; loaded when a film is
 * asked for.
 */
import { pageTurn } from '../ldraw/read-model';
import type { ViewBox } from '../ldraw/sign-side';
import { FilmEncoder } from './encode';
import { paintFilm, type FilmEnd } from './paint';
import { FILM, perSecondFor, planFilm, type FilmMoment } from './plan';

export interface FilmWish {
  /** The canvas the film's pictures are put together on, which the page shows meanwhile. */
  readonly canvas: HTMLCanvasElement;
  /** How long the run took, ms. */
  readonly runMs: number;
  /** Draws the run as it was at this time, and gives the canvas it is on. */
  readonly drawRun: (runMs: number) => HTMLCanvasElement;
  readonly end: FilmEnd;
  /** Where the robot is when the run is over, in the film's points: the sign stays off it. */
  readonly robot: () => ViewBox | null;
  /** How much is done, 0 to 1. */
  readonly onDone: (share: number) => void;
  readonly signal: AbortSignal;
}

/** So many pictures are timed first, and the first of them not counted: it sets everything up. */
const TIMED = 4;

/** The film's file, or `null` when it was stopped. */
export async function makeFilm(wish: FilmWish): Promise<Blob | null> {
  const { canvas, runMs, drawRun, end, robot, onDone, signal } = wish;
  canvas.width = FILM.width;
  canvas.height = FILM.height;
  // Each picture is read back: on a canvas the graphics chip keeps, that is the slow part.
  const pen = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  if (!pen) throw new Error('This browser cannot draw a picture.');

  // A slow device makes half as many pictures, not a wait of minutes.
  let from = 0;
  for (let k = 0; k < TIMED; k += 1) {
    if (k === 1) from = performance.now();
    paintFilm(pen, drawRun(0), { speed: planFilm(runMs).speed, after: 0, end });
    pen.getImageData(0, 0, 1, 1);
    await pageTurn();
    if (signal.aborted) return null;
  }
  const plan = planFilm(runMs, perSecondFor(runMs, (performance.now() - from) / (TIMED - 1)));

  const encoder = new FilmEncoder(plan.perSecond);
  try {
    let last: FilmMoment | null = null;
    for (let k = 0; k < plan.pictures; k += 1) {
      const moment = plan.at(k);
      // Before the robot drives and while the end is held, nothing has changed: nothing is drawn.
      const same = last?.runMs === moment.runMs && last.after === moment.after;
      if (!same) {
        const { after } = moment;
        const keepFree = after > 0 ? robot() : null;
        paintFilm(pen, drawRun(moment.runMs), { speed: plan.speed, after, end, robot: keepFree });
      }
      await encoder.add(same ? null : pen);
      last = moment;
      onDone((k + 1) / plan.pictures);
      await pageTurn();
      if (signal.aborted) return null;
    }
    const film = await encoder.finish();
    return signal.aborted ? null : film;
  } finally {
    encoder.close();
  }
}
