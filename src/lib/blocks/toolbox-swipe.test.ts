import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';
import { swipesAlong } from './toolbox-swipe';

describe('a finger on the toolbox', () => {
  it('moves the blocks along when it goes their way, a little off it too', () => {
    expect(swipesAlong(-12, 0, true)).toBe(true);
    expect(swipesAlong(12, -5, true)).toBe(true);
    expect(swipesAlong(0, -12, false)).toBe(true);
    expect(swipesAlong(4, 12, false)).toBe(true);
  });

  it('takes the block when it goes to the program', () => {
    expect(swipesAlong(0, 12, true)).toBe(false);
    expect(swipesAlong(10, 10, true)).toBe(false);
    expect(swipesAlong(12, 0, false)).toBe(false);
    expect(swipesAlong(10, 10, false)).toBe(false);
  });

  // ./toolbox-swipe.ts wraps one of Blockly's own methods and reads three of its fields. When an
  // upgrade renames any of them the swipe is Blockly's own again: this says so first.
  it('still has the names it reads in Blockly', () => {
    const prototype = Blockly.Gesture.prototype as unknown as Record<string, unknown>;
    expect(typeof prototype.updateIsDragging).toBe('function');
    expect(typeof prototype.updateIsDraggingWorkspace).toBe('function');
    const source = String(Blockly.Gesture);
    for (const field of ['currentDragDeltaXY', 'calledUpdateIsDragging', 'flyout']) {
      expect(source, field).toContain(`this.${field}`);
    }
    expect(typeof Blockly.HorizontalFlyout.prototype.isScrollable).toBe('function');
    expect(String(Blockly.Flyout)).toContain('horizontalLayout');
  });
});
