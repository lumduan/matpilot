// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installQuickFields } from './quick-fields';

/** Protected in Blockly's types: what quick-fields.ts reads. */
interface FieldInside {
  fieldGroup_: SVGGElement | null;
}

describe('installQuickFields', () => {
  afterEach(() => void vi.restoreAllMocks());

  // When this fails, Blockly no longer throws there, and quick-fields.ts can go.
  it('is still needed: Blockly throws, and answers false, for a field without an element', () => {
    const field = new Blockly.FieldNumber(3);
    expect((field as unknown as FieldInside).fieldGroup_).toBeNull();
    expect(() => field.getFocusableElement()).toThrow();
    expect(Blockly.Field.prototype.recomputeAriaContext.call(field)).toBe(false);
  });

  it('answers the same with no error made, and leaves a field that has its element to Blockly', () => {
    const blocklys = vi
      .spyOn(Blockly.Field.prototype, 'recomputeAriaContext')
      .mockImplementation(() => true);
    installQuickFields();
    installQuickFields();
    const field = new Blockly.FieldNumber(3);
    const asked = vi.spyOn(field, 'getFocusableElement');
    blocklys.mockClear();

    expect(Blockly.Field.prototype.recomputeAriaContext.call(field)).toBe(false);
    field.setValue(4);
    expect(asked).not.toHaveBeenCalled();
    expect(blocklys).not.toHaveBeenCalled();

    const element = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    (field as unknown as FieldInside).fieldGroup_ = element;
    expect(Blockly.Field.prototype.recomputeAriaContext.call(field)).toBe(true);
    expect(blocklys).toHaveBeenCalledTimes(1);
  });
});
