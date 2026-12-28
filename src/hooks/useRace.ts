'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useLessMotion } from '@/hooks/useWatchToPass';
import type { JobId } from '@/lib/learn/race/jobs';
import { RACES, type RaceId } from '@/lib/learn/race/races';
import {
  aiOutcomeOf,
  outcomeOf,
  startOf,
  step,
  type RaceMove,
  type RaceState,
} from '@/lib/learn/race/flow';
import type { Outcome } from '@/lib/learn/race/run';

/**
 * A race (ADR 0040): its state and moves (src/lib/learn/race/flow.ts), and the clock of the run
 * that plays, in the race's own time.
 */
export interface Racing {
  readonly state: RaceState;
  readonly move: (move: RaceMove) => void;
  readonly mine: Outcome;
  readonly theirs: Outcome;
  /** Where the run is, in the race's unit; past every end when nothing plays. */
  readonly time: number;
  /** Goes straight to the end of the run that plays. */
  readonly skip: () => void;
}

/** Later than any plan's end. */
export const AFTER = 1e6;
/** A long run (race 4: a minute of trying) goes quicker once its first seconds were watched. */
const SLOW_UNTIL = 6;
const HURRY = 9;

export function useRace(race: RaceId): Racing {
  const [state, move] = useReducer(step, race, startOf);
  const [time, setTime] = useState(AFTER);
  const lessMotion = useLessMotion();
  const mine = useMemo(() => outcomeOf(state), [state]);
  const theirs = useMemo(() => aiOutcomeOf(state), [state]);
  const { playing, stage } = state;
  // In the plan stage only the child's plan runs; afterwards both do.
  const end = stage === 'plan' ? mine.end : Math.max(mine.end, theirs.end);
  const skipped = useRef(false);

  useEffect(() => {
    if (!playing) return;
    skipped.current = lessMotion;
    const { speed } = RACES[race];
    let at = 0;
    let before = 0;
    let frame = 0;
    const tick = (now: number) => {
      const seconds = before === 0 ? 0 : Math.min(0.1, (now - before) / 1000);
      before = now;
      const hurry = race === 'bridge' && at > SLOW_UNTIL && end > 2 * SLOW_UNTIL ? HURRY : 1;
      at += seconds * speed * hurry;
      if (skipped.current || at >= end) {
        setTime(AFTER);
        move({ type: 'finish' });
        return;
      }
      setTime(at);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, race, end, lessMotion]);

  const skip = useCallback(() => {
    skipped.current = true;
  }, []);
  // The first picture of a run is its start, before the clock's first tick.
  return { state, move, mine, theirs, time: playing && time === AFTER ? 0 : time, skip };
}

/** How far a mouse goes before a box is lifted, and how long a finger rests on one. */
const LIFT_PX = 7;
const LIFT_MS = 190;
/** A box dropped this near a place goes there. */
const NEAR_PX = 46;

/** A box in the air: how big it is drawn, and where the pointer is in the window. */
export interface Lifted {
  readonly job: JobId;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface BoxDrag {
  readonly lifted: Lifted | null;
  /** The place the box would go to now: its number among the places shown. */
  readonly near: number | null;
  readonly down: (event: React.PointerEvent<HTMLElement>, job: JobId) => void;
  /** Whether a press that ends now was a drag, and no press of the box. */
  readonly dragged: () => boolean;
}

/** The number of the place (`data-place`) near a point of the window, or `null`. */
function nearestPlace(root: HTMLElement | null, x: number, y: number): number | null {
  let found: number | null = null;
  let least = NEAR_PX;
  for (const place of root?.querySelectorAll<HTMLElement>('[data-place]') ?? []) {
    const { left, right, top, bottom } = place.getBoundingClientRect();
    const across = Math.max(left - x, 0, x - right);
    const down = Math.max(top - y, 0, y - bottom);
    // Of two places the point is in, the one whose middle is nearer.
    const far = Math.hypot(across, down) + Math.abs(y - (top + bottom) / 2) * 0.02;
    if (far < least) {
      least = far;
      found = Number(place.dataset.place);
    }
  }
  return found;
}

/**
 * Dragging the boxes of a race: a mouse lifts one at once, a finger after a short press, so that the
 * page still scrolls. `root` holds the places, marked `data-place` with their numbers; while a box is
 * in the air the page is asked which one is near.
 */
export function useBoxDrag({
  root,
  enabled,
  onLift,
  onDrop,
}: {
  readonly root: React.RefObject<HTMLElement | null>;
  readonly enabled: boolean;
  readonly onLift: (job: JobId) => void;
  /** The number of the place it was dropped at, or `null` for nowhere. */
  readonly onDrop: (job: JobId, place: number | null) => void;
}): BoxDrag {
  const [lifted, setLifted] = useState<Lifted | null>(null);
  const [near, setNear] = useState<number | null>(null);
  const held = useRef<{
    job: JobId;
    box: HTMLElement;
    pointer: number;
    touch: boolean;
    x: number;
    y: number;
    fromX: number;
    fromY: number;
    up: boolean;
    timer: number;
  } | null>(null);
  const wasDrag = useRef(false);
  const calls = useRef({ onLift, onDrop, enabled });
  useEffect(() => {
    calls.current = { onLift, onDrop, enabled };
  });

  /** The box in the air is at the pointer; the place under it is the one it would go to. */
  const follow = useCallback(() => {
    const at = held.current;
    if (!at?.up) return;
    const { x, y } = at;
    setLifted((was) => was && { ...was, x, y });
    setNear(nearestPlace(root.current, x, y));
  }, [root]);
  // Its places are drawn after it was lifted.
  const up = lifted !== null;
  useEffect(() => {
    if (up) follow();
  }, [up, follow]);
  const liftNow = useCallback(() => {
    const at = held.current;
    if (!at || !calls.current.enabled) return;
    const { width, height } = at.box.getBoundingClientRect();
    at.up = true;
    calls.current.onLift(at.job);
    setLifted({
      job: at.job,
      x: at.x,
      y: at.y,
      width: Math.min(width, 150),
      height: Math.min(height, 64),
    });
  }, []);

  useEffect(() => {
    const letGo = () => {
      if (held.current) window.clearTimeout(held.current.timer);
      held.current = null;
      setLifted(null);
      setNear(null);
    };
    const onMove = (event: PointerEvent) => {
      const at = held.current;
      if (!at || event.pointerId !== at.pointer) return;
      at.x = event.clientX;
      at.y = event.clientY;
      if (at.up) {
        follow();
        return;
      }
      if (Math.hypot(at.x - at.fromX, at.y - at.fromY) <= LIFT_PX) return;
      // A finger that moves first is scrolling the page.
      if (at.touch) letGo();
      else liftNow();
    };
    const onUp = (event: PointerEvent) => {
      const at = held.current;
      if (!at || event.pointerId !== at.pointer) return;
      if (at.up) {
        const place = event.type === 'pointerup' ? nearestPlace(root.current, at.x, at.y) : null;
        // The press that ends here is no press of whatever is under it.
        wasDrag.current = true;
        window.setTimeout(() => {
          wasDrag.current = false;
        }, 60);
        calls.current.onDrop(at.job, place);
      }
      letGo();
    };
    const onKey = (event: KeyboardEvent) => {
      const at = held.current;
      if (event.key !== 'Escape' || !at?.up) return;
      calls.current.onDrop(at.job, null);
      letGo();
    };
    const onTouchMove = (event: TouchEvent) => {
      if (held.current?.up) event.preventDefault();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    // Not passive: a page may not scroll away under a box that a finger carries.
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      letGo();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, [root, follow, liftNow]);

  const down = (event: React.PointerEvent<HTMLElement>, job: JobId) => {
    wasDrag.current = false;
    if (!enabled || event.button !== 0 || !event.isPrimary) return;
    const touch = event.pointerType !== 'mouse';
    held.current = {
      job,
      box: event.currentTarget,
      pointer: event.pointerId,
      touch,
      x: event.clientX,
      y: event.clientY,
      fromX: event.clientX,
      fromY: event.clientY,
      up: false,
      timer: touch ? window.setTimeout(liftNow, LIFT_MS) : 0,
    };
  };
  return { lifted, near, down, dragged: () => wasDrag.current };
}

/** An element's width, kept as the page changes; `start` until it is measured. */
export function useWidth(element: React.RefObject<HTMLElement | null>, start: number): number {
  const [width, setWidth] = useState(start);
  useEffect(() => {
    const at = element.current;
    if (!at) return;
    const observer = new ResizeObserver(() => setWidth(at.clientWidth));
    observer.observe(at);
    return () => observer.disconnect();
  }, [element]);
  return width;
}
