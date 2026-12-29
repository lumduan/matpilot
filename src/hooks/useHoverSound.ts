import type { PointerEvent } from 'react';
import { playHover } from '@/lib/sound/player';

/**
 * A small tick as the mouse comes onto a picture card (the maintainer's ask of 2026-12-29). For a
 * mouse only: a finger's touch is a press, and its page opens. Put it on what stays still, not on
 * a card that lifts under the pointer: at the card's lower edge the lifting would leave the
 * pointer and meet it again, ticking on and on.
 */
export function useHoverSound(): (event: PointerEvent) => void {
  return tick;
}

const tick = (event: PointerEvent) => {
  if (event.pointerType === 'mouse') playHover();
};
