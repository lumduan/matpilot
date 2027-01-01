/**
 * What a run is about, in the window: on a phone, and on a tablet held upright, a level is one
 * column and the page scrolls. Run is under the 3D view and the blocks under Run, so a child who
 * pressed Run beside the blocks saw nothing happen: the robot drove, and Success came, above the
 * window (walking level 1-1 at 390 × 844, 2026-12-26). So the page goes to the robot as a run
 * starts, and at its end to what was said about it. Side by side (a wide window) all of it is in the
 * window already and nothing moves, but in a low one, where the page scrolls too.
 */

/**
 * A level is one column in a window this narrow, or as low as a large phone on its side, whose robot
 * had a strip of 45 px. As src/app/globals.css has it, and by the reader's own text size, which is
 * what the buttons between the robot and the blocks grow with. Not in any low window: some browsers
 * make a tablet's window lower for the keyboard, and the parts that change their place with the
 * layout (LevelPlayer) would lose what is being typed.
 */
export const ONE_COLUMN = '(max-width: 56.24rem), (max-width: 59.99rem) and (max-height: 31.99rem)';

/** How much of a thing must be in the window for the page to stay where it is. */
const ENOUGH = 0.9;

/** Whether nearly all of an element's height is in a window this high. */
export const wellInWindow = (
  box: { readonly top: number; readonly bottom: number },
  height: number,
): boolean =>
  Math.min(box.bottom, height) - Math.max(box.top, 0) >= ENOUGH * (box.bottom - box.top);

/**
 * Scrolls the page so that `seen` is in the window, with `from` (or itself) at the window's top, only
 * when more than an edge of it is outside. A page that need not
 * move does not: a second press lands on Run, not on what came in its place
 * (scripts/e2e/learn_run_controls.py). At once when the device asks for less motion.
 */
export function bringIntoWindow(
  seen: Element | null | undefined,
  lessMotion: boolean,
  from: Element | null = null,
): void {
  if (!seen) return;
  if (wellInWindow(seen.getBoundingClientRect(), window.innerHeight)) return;
  (from ?? seen).scrollIntoView({ behavior: lessMotion ? 'auto' : 'smooth', block: 'start' });
}

/**
 * The other way round: side by side, what a press opened under the blocks (the level's Python) can be
 * below a low window, so the page moves just far enough to show it. In one column it opens above the
 * button that was pressed, and nothing moves.
 */
export function showOpened(opened: Element | null | undefined, lessMotion: boolean): void {
  if (!opened || window.matchMedia?.(ONE_COLUMN).matches) return;
  if (wellInWindow(opened.getBoundingClientRect(), window.innerHeight)) return;
  opened.scrollIntoView({ behavior: lessMotion ? 'auto' : 'smooth', block: 'nearest' });
}
