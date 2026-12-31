import { useSyncExternalStore } from 'react';
import type { ShapeId } from '@/lib/learn/draw';
import { INKS, readInk, type Ink } from '@/lib/learn/drawn-line';
import type { Paper } from '@/lib/learn/paper-picture';

/**
 * What is on the paper of Draw with the robot (ADR 0059) besides the run: the line's colour, kept in
 * this browser, and the picture to try whose dots are on the mat, for this visit only. One store, for
 * the buttons that change them and the view that draws them (./useRunView3d.ts).
 */
export const INK_KEY = 'matpilot.draw.ink.v1';

const START: Paper = { ink: INKS[0]!, shape: null };
const listeners = new Set<() => void>();
/** `null` until it is asked for on the page, where the colour kept is read. */
let now: Paper | null = null;

export function paperNow(): Paper {
  if (now) return now;
  let ink = START.ink;
  try {
    ink = readInk(window.localStorage.getItem(INK_KEY));
  } catch {
    // The first colour then.
  }
  now = { ...START, ink };
  return now;
}

function set(change: Partial<Paper>) {
  now = { ...paperNow(), ...change };
  for (const listener of [...listeners]) listener();
}

export function chooseInk(ink: Ink) {
  try {
    window.localStorage.setItem(INK_KEY, ink);
  } catch {
    // Not remembered; the colour still holds on this page.
  }
  set({ ink });
}

/** Puts a picture's dots on the mat, or takes them away. */
export const chooseShape = (shape: ShapeId | null) => set({ shape });

export function useDrawing(): Paper {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    paperNow,
    () => START,
  );
}
