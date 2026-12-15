import * as Blockly from 'blockly/core';
import { describe, expect, it } from 'vitest';

// ./sheet.ts wraps Blockly's Gesture.doBlockClick and reads three of its fields to catch a touch
// tap on a toolbox block. When a Blockly upgrade renames any of them, a tap goes back to Blockly's
// own (nothing breaks, but the card no longer shows on a touch screen): this test says so first.
describe('Blockly, as the touch help uses it', () => {
  it('still has Gesture.doBlockClick and the fields it reads', () => {
    const prototype = Blockly.Gesture.prototype as unknown as Record<string, unknown>;
    expect(typeof prototype.doBlockClick).toBe('function');
    const source = String(Blockly.Gesture);
    for (const field of ['mostRecentEvent', 'targetBlock', 'flyout']) {
      expect(source, field).toContain(`this.${field}`);
    }
  });
});
