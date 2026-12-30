import { useSyncExternalStore } from 'react';

/**
 * Whether this visit's Learn levels are drawn flat, from straight above, in place of 3D
 * (ADR 0054), and why: the browser cannot draw in 3D, or this device takes long to draw it. One
 * answer for every view on the page: the level's own and "Watch how to pass". A 3D view that
 * `failed` for another reason (its code did not come) is flat alone: the next one tries again
 * (./useRunView3d.ts).
 */
export type FlatWhy = 'no-webgl' | 'slow' | 'failed';

/** A picture that takes longer than this to draw is slow, ms: under four a second. */
const SLOW_MS = 250;
/** One that takes this long is slow without a second look, which would take as long again. */
const SURELY_SLOW_MS = 1000;

/** Kept for the visit (this tab) once the reader asks for 3D on a slow device: `always`. */
export const VIEW_3D_KEY = 'matpilot.view-3d.tab';

let why: 'no-webgl' | 'slow' | null = null;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};

const always3d = () => {
  try {
    return sessionStorage.getItem(VIEW_3D_KEY) === 'always';
  } catch {
    return false;
  }
};

/** Draws flat from now on. A slow 3D view stays when the reader asked for it. */
export function goFlat(reason: 'no-webgl' | 'slow') {
  if (why !== null || (reason === 'slow' && always3d())) return;
  why = reason;
  tell();
}

/**
 * How one view is judged by the time a picture took (`RunViewSetup.onTimed`): slow when two
 * pictures were, as one may have met a busy moment. `true`: time another.
 */
export function slowJudge(): (ms: number) => boolean {
  let slowOnce = false;
  return (ms) => {
    if (ms <= SLOW_MS) return false;
    if (ms < SURELY_SLOW_MS && !slowOnce) {
      slowOnce = true;
      return true;
    }
    goFlat('slow');
    return false;
  };
}

/** Back to 3D for this visit: the reader's own choice on a slow device. */
export function ask3d() {
  try {
    sessionStorage.setItem(VIEW_3D_KEY, 'always');
  } catch {
    // Until the page is loaded again then.
  }
  why = null;
  tell();
}

export function useFlatWhy(): 'no-webgl' | 'slow' | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => why,
    () => null,
  );
}
