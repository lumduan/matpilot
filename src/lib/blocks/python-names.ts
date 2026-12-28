/**
 * The Python names of variables and lists, which a child may call anything, in any language.
 *
 * Blockly writes each letter Python's plain names cannot have as its bytes: a Thai letter becomes
 * nine characters (`ก` is `_E0_B8_81`). The hub's compiler refuses a name longer than 255 (“name
 * too long”, seen with the mpy-cross this site uses, 2026-12-28: 28 Thai letters compile, 29 do
 * not), with no word of which name. So a long name is cut before Blockly writes it; two that are
 * the same once cut get different names, as any two names that are the same do.
 */
import * as Blockly from 'blockly/core';

/** Room for the number Blockly adds to a second name that is the same, below the 255 allowed. */
export const LONGEST_NAME = 200;

/** `name`, less the letters at its end that would make its Python name too long. */
export function shortEnough(name: string): string {
  if (name.length * 12 <= LONGEST_NAME) return name;
  let length = 0;
  let kept = '';
  for (const letter of name) {
    // A plain letter stays one character; each byte of another becomes three.
    length += /^[\w ]$/.test(letter) ? 1 : new TextEncoder().encode(letter).length * 3;
    if (length > LONGEST_NAME) break;
    kept += letter;
  }
  return kept;
}

export class PythonNames extends Blockly.Names {
  override getDistinctName(name: string, type: Blockly.Names.NameType | string): string {
    return super.getDistinctName(shortEnough(name), type);
  }
}
