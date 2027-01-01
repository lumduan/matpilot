import * as Blockly from 'blockly/core';

/**
 * A long program opens sooner. Blockly 13 tells screen readers about a field each time its value is
 * set (`Field.recomputeAriaContext`), and asks for the field's element first. A block is given its
 * values before it is drawn: no field has an element yet, Blockly throws an error to say so and
 * catches it at once, and an error is dear to make in a script as large as Blockly's. Those errors
 * took 40 % of the time to open a program of 200 blocks (2026-12-31). A field without an element is
 * now answered at once, with what Blockly answers after the error: not to be told about yet.
 */

/** What Blockly 13's `Field` has that this reads and wraps (`fieldGroup_` is protected). */
interface FieldInside {
  fieldGroup_: SVGGElement | null;
  recomputeAriaContext?: (this: FieldInside) => boolean;
}

let installed = false;

/** Spares the errors from now on (once for the page). */
export function installQuickFields(): void {
  if (installed) return;
  installed = true;
  const prototype = Blockly.Field.prototype as unknown as FieldInside;
  const original = prototype.recomputeAriaContext;
  if (typeof original !== 'function') return;
  prototype.recomputeAriaContext = function () {
    return this.fieldGroup_ ? original.call(this) : false;
  };
}
