'use client';

import {
  useCallback,
  useRef,
  useState,
  type AnimationEvent,
  type FocusEvent,
  type PointerEvent,
} from 'react';

/**
 * When the "how to measure" pictures move (globals.css, `.measure-move`). Every picture begins and
 * ends at rest and all its parts take the same time, so it is only ever stopped at the end of a
 * round: never half way, with the ruler in the air.
 */

/** Moves while it is pointed at or gone into, then on to the end of its round. */
export function useMovesWhilePointed(myTurn = false, onTurnOver?: () => void) {
  const wanted = useRef({ pointed: false, inside: false });
  const [moving, setMoving] = useState(false);
  const want = (change: Partial<{ pointed: boolean; inside: boolean }>) => {
    wanted.current = { ...wanted.current, ...change };
    if (wanted.current.pointed || wanted.current.inside) setMoving(true);
  };
  return {
    moving: moving || myTurn,
    handlers: {
      onPointerEnter: (event: PointerEvent) =>
        event.pointerType === 'mouse' && want({ pointed: true }),
      onPointerLeave: () => want({ pointed: false }),
      onFocus: () => want({ inside: true }),
      onBlur: (event: FocusEvent) =>
        !event.currentTarget.contains(event.relatedTarget) && want({ inside: false }),
      // The picture's own round (its parts each tell of theirs too).
      onAnimationIteration: (event: AnimationEvent) => {
        if (event.animationName !== 'measure-round') return;
        if (myTurn) onTurnOver?.();
        if (!wanted.current.pointed && !wanted.current.inside) setMoving(false);
      },
    },
  };
}

/**
 * A touch screen has nothing to point with: there a row of pictures moves by itself when it comes
 * into the window, one after the other, each once. With a mouse only `first` does, once, when the
 * row is opened: the length to begin with on a robot that is still to be measured. Give `ref` to
 * the row.
 */
export function useTakeTurns(
  count: number,
  first: number | null = null,
): {
  readonly ref: (element: Element | null) => (() => void) | undefined;
  readonly turn: number | null;
  readonly next: () => void;
} {
  const [turn, setTurn] = useState<number | null>(null);
  // As the row was opened: a length measured since does not start the next one.
  const [opening] = useState(first);
  const ref = useCallback(
    (element: Element | null) => {
      const touch = window.matchMedia('(hover: none)').matches;
      if (!element || (!touch && opening === null)) return undefined;
      const watcher = new IntersectionObserver(
        ([change]) => {
          if (touch) setTurn(change?.isIntersecting ? 0 : null);
          else if (change?.isIntersecting) {
            setTurn(opening);
            watcher.disconnect();
          }
        },
        { threshold: touch ? 0.5 : 0.25 },
      );
      watcher.observe(element);
      return () => watcher.disconnect();
    },
    [opening],
  );
  const next = useCallback(
    () =>
      setTurn((now) =>
        now === null || now + 1 >= count || !window.matchMedia('(hover: none)').matches
          ? null
          : now + 1,
      ),
    [count],
  );
  return { ref, turn, next };
}
