/**
 * What a run is about, in the window: on a phone, and on a tablet held upright, a level is one
 * column and the page scrolls. Run is under the 3D view and the blocks under Run, so a child who
 * pressed Run beside the blocks saw nothing happen: the robot drove, and Success came, above the
 * window (walking level 1-1 at 390 × 844, 2026-12-26). So the page goes to the robot as a run
 * starts, and at its end to what was said about it. Side by side (a wide window) nothing moves.
 */

/** A level is one column up to this width, as src/app/globals.css has it. */
export const ONE_COLUMN = '(max-width: 899px)';

/** Whether an element's top and bottom are both in a window this high (the browser's rounding). */
export const wholeInWindow = (
  box: { readonly top: number; readonly bottom: number },
  height: number,
): boolean => box.top >= -1 && box.bottom <= height + 1;

/**
 * Scrolls the page so that `element` starts at the window's top, in a level of one column and only
 * when some of the element is outside the window. At once when the device asks for less motion.
 */
export function bringIntoWindow(element: Element | null, lessMotion: boolean): void {
  if (!element || !window.matchMedia?.(ONE_COLUMN).matches) return;
  if (wholeInWindow(element.getBoundingClientRect(), window.innerHeight)) return;
  element.scrollIntoView({ behavior: lessMotion ? 'auto' : 'smooth', block: 'start' });
}
