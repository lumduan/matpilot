import { useSyncExternalStore } from 'react';

/**
 * Whether this visit's Learn levels are drawn flat, from straight above, in place of 3D
 * (ADR 0054), and why: the browser cannot draw in 3D, the 3D view failed, or this device takes
 * long to draw it. One answer for every view on the page: the level's own and "Watch how to pass".
 */
export type FlatWhy = 'no-webgl' | 'failed' | 'slow';

/** A picture that takes longer than this to draw is slow, ms: under four a second. */
export const SLOW_MS = 250;

/** Kept in this browser once the reader asks for 3D again on a slow device: `always`. */
export const VIEW_3D_KEY = 'matpilot.view-3d.v1';

let why: FlatWhy | null = null;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};

const always3d = () => {
  try {
    return localStorage.getItem(VIEW_3D_KEY) === 'always';
  } catch {
    return false;
  }
};

/** Draws flat from now on. A slow 3D view stays when the reader asked for it. */
export function goFlat(reason: FlatWhy) {
  if (why !== null || (reason === 'slow' && always3d())) return;
  why = reason;
  tell();
}

/** Back to 3D, for good on this browser: the reader's own choice on a slow device. */
export function ask3d() {
  try {
    localStorage.setItem(VIEW_3D_KEY, 'always');
  } catch {
    // For this visit then.
  }
  why = null;
  tell();
}

export function useFlatWhy(): FlatWhy | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => why,
    () => null,
  );
}
