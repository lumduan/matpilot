/**
 * The window that asks for a block's number or word on a phone or a tablet, made for a finger.
 *
 * With a mouse, Blockly types a value inside the block, the old one selected. On a phone or an iPad
 * it opens a window of its own instead (`FieldInput.showEditor_`, `modalInputs`), and that window
 * was made for a mouse. Walking Learn's first level on a phone (2026-12-26): the old number was not
 * selected, so 450 typed over 100 made 100450; the letters' keyboard came up for a number; OK was
 * 35 × 24 px; its type was 13 px, which makes an iPhone zoom the page in and leave it there; and its
 * words were the blocks' English on a Thai page.
 *
 * `installValueDialog` keeps Blockly's window (its focus and its answer) and, once it is open,
 * selects the old value, asks for the numbers' keyboard when a number field asks, and gives the
 * window's own words in the language the site shows, as the help card's are (./help/texts.ts; the
 * blocks themselves keep the blocks' language). Its sizes, colours and place, clear of the
 * keyboard, are `.blocklyDialog` in src/app/globals.css. ./value-dialog.test.ts says what this
 * reads of Blockly, for an upgrade that renames it.
 */
import * as Blockly from 'blockly/core';
import { blockHelpTexts } from './help/texts';

type Ask = (message: string, value: string, callback: (result: string | null) => void) => void;

/** What Blockly 13's number fields have that this wraps (protected in TypeScript). */
interface NumberFieldInside {
  showEditor_(event?: Event, quietInput?: boolean, manageEphemeralFocus?: boolean): void;
}

/** A number field is asking now: its window is opened inside its `showEditor_`. */
let numberAsks = false;

/** Makes Blockly's open window fit a finger; `number` when a number field asked. */
export function fitValueDialog(dialog: HTMLElement, number: boolean, changes: boolean): void {
  const { lang, labels } = blockHelpTexts();
  const say = (selector: string, words: string) => {
    const element = dialog.querySelector<HTMLElement>(selector);
    if (!element) return;
    element.textContent = words;
    element.lang = lang;
  };
  // A name's window asks its own question, in the blocks' words.
  if (changes) say('.blocklyDialogPrompt', labels.change);
  say('.blocklyDialogConfirmButton', labels.ok);
  say('.blocklyDialogCancelButton', labels.cancel);
  const input = dialog.querySelector('input');
  if (!input) return;
  input.autocomplete = 'off';
  input.enterKeyHint = 'done';
  if (number && Number.isFinite(Number(input.value))) {
    // type="number", not inputmode: an iPhone's number pads have no minus sign, and a turn or a
    // speed may need one. The field itself keeps the value in its range, so the browser does not
    // (`noValidate`).
    input.type = 'number';
    input.step = 'any';
    if (input.form) input.form.noValidate = true;
    // The keyboard is chosen as the box takes the focus, which it did as text.
    input.blur();
    input.focus();
  }
  input.select();
}

let installed = false;

/** Every window that asks for a value fits a finger from now on (once for the page). */
export function installValueDialog(): void {
  if (installed) return;
  installed = true;
  const fields = Blockly.FieldNumber.prototype as unknown as NumberFieldInside;
  const original = fields.showEditor_;
  if (typeof original === 'function') {
    fields.showEditor_ = function (...args) {
      numberAsks = true;
      try {
        original.apply(this, args);
      } finally {
        numberAsks = false;
      }
    };
  }
  const ask: Ask = (message, value, callback) => {
    // Blockly's own window: with no function set, `prompt` opens it at once.
    Blockly.dialog.setPrompt();
    try {
      Blockly.dialog.prompt(message, value, callback);
    } finally {
      Blockly.dialog.setPrompt(ask);
    }
    const dialog = [...document.querySelectorAll<HTMLElement>('dialog.blocklyDialog')].at(-1);
    if (dialog) fitValueDialog(dialog, numberAsks, message === Blockly.Msg.CHANGE_VALUE_TITLE);
  };
  Blockly.dialog.setPrompt(ask);
}
