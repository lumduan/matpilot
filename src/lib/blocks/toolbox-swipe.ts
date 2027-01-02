/**
 * A finger moves the toolbox's blocks along, also when it lands on one of them (proposed 2027-01-02).
 *
 * Blockly told a swipe along its flyout from a block pulled out of it until version 12
 * (`isDragTowardWorkspace`). In 13.5 a finger on a block always takes that block
 * (`Gesture.updateIsDragging` in core/gesture.ts), and let go over the flyout it is thrown away: nothing
 * seems to happen. In a Learn level on a phone the blocks fill their row, so "repeat", off its right end,
 * could be reached by the scroll bar only. A mouse keeps Blockly's own way: it has a wheel.
 */
import * as Blockly from 'blockly/core';

/** How far off the row's own direction a swipe may point, in degrees: a thumb moves in an arc. */
const OFF_DEG = 30;

/** Whether a finger that moved by (`x`, `y`) swipes along the row (or the column) of blocks. */
export function swipesAlong(x: number, y: number, row: boolean): boolean {
  const [along, across] = row ? [Math.abs(x), Math.abs(y)] : [Math.abs(y), Math.abs(x)];
  return along > 0 && across <= along * Math.tan((OFF_DEG * Math.PI) / 180);
}

/** What a Blockly 13 gesture holds that this needs (Blockly's own names; ./toolbox-swipe.test.ts). */
interface GestureInside {
  flyout: (Blockly.IFlyout & { horizontalLayout: boolean }) | null;
  currentDragDeltaXY: { x: number; y: number };
  calledUpdateIsDragging: boolean;
  updateIsDraggingWorkspace(): void;
}

let installed = false;

/** Installs it, once for the page. A Blockly that names these otherwise keeps its own way. */
export function installToolboxSwipe(): void {
  if (installed) return;
  installed = true;
  const prototype = Blockly.Gesture.prototype as unknown as {
    updateIsDragging?: (this: GestureInside, event: PointerEvent) => void;
    updateIsDraggingWorkspace?: () => void;
  };
  const original = prototype.updateIsDragging;
  if (!original || typeof prototype.updateIsDraggingWorkspace !== 'function') return;
  prototype.updateIsDragging = function (this: GestureInside, event: PointerEvent) {
    const { flyout, currentDragDeltaXY: by } = this;
    if (
      flyout &&
      event.pointerType !== 'mouse' &&
      flyout.isScrollable() &&
      swipesAlong(by.x, by.y, flyout.horizontalLayout)
    ) {
      this.calledUpdateIsDragging = true;
      this.updateIsDraggingWorkspace();
      return;
    }
    original.call(this, event);
  };
}
