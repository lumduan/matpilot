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
 * into the window, one after the other, each once. Give the first to the row as its `ref`.
 */
export function useTakeTurns(count: number): {
  readonly ref: (element: Element | null) => (() => void) | undefined;
  readonly turn: number | null;
  readonly next: () => void;
} {
  const [turn, setTurn] = useState<number | null>(null);
  const ref = useCallback((element: Element | null) => {
    if (!element || !window.matchMedia('(hover: none)').matches) return undefined;
    const watcher = new IntersectionObserver(
      ([change]) => setTurn(change?.isIntersecting ? 0 : null),
      { threshold: 0.5 },
    );
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  const next = useCallback(
    () => setTurn((now) => (now === null || now + 1 >= count ? null : now + 1)),
    [count],
  );
  return { ref, turn, next };
}
