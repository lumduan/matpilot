/**
 * Where a level's left column stands as a run's result comes. Side by side (a laptop), the result
 * stands right under the goal, before Watch how to pass, the real mat and the hints: at 1280 × 800
 * it was under all of them, and after an error only its first line and the reason were in the
 * window, not what to try. Only this column scrolls: the robot, Run and the blocks beside it stay
 * where the child's pointer is.
 */

/** A little air under the result, so its last line is not on the column's edge. */
const AIR = 8;

/**
 * The column's scroll position that shows the whole result with the goal over it, as near as can be
 * to where the column is now. A result too long for both keeps the goal at the top and the result
 * right under it. Everything is measured from the top of what the column holds.
 */
export function columnScroll(
  now: number,
  height: number,
  goalTop: number,
  resultBottom: number,
): number {
  const least = Math.min(Math.max(0, resultBottom + AIR - height), goalTop);
  return Math.min(Math.max(now, least), goalTop);
}

/** Scrolls `column`, and nothing else, so that `result` can be read under `goal`. */
export function showUnderGoal(column: HTMLElement, goal: Element, result: Element): void {
  const { top } = column.getBoundingClientRect();
  const now = column.scrollTop;
  const within = (y: number) => y - top + now;
  const next = columnScroll(
    now,
    column.clientHeight,
    within(goal.getBoundingClientRect().top),
    within(result.getBoundingClientRect().bottom),
  );
  if (next !== now) column.scrollTop = next;
}
