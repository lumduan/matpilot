// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FUNCTION_BLOCKS } from './functions';
import { FieldName } from './name-field';
import { registerBlocks } from './register';

/** A text field's own parts, protected in TypeScript. */
interface FieldInside {
  isBeingEdited_: boolean;
  valueWhenEditorWasOpened_: string | null;
  showEditor_(): void;
}

let workspace: Blockly.Workspace;

function defineBlock() {
  return Blockly.serialization.blocks.append(
    {
      type: FUNCTION_BLOCKS.define,
      fields: { NAME: 'step', INPUT_i1: 'x', INPUT_i2: 'y' },
      extraState: {
        inputs: [
          { id: 'i1', name: 'x' },
          { id: 'i2', name: 'y' },
        ],
      },
    },
    workspace,
  );
}

const inputsOf = (block: Blockly.Block) =>
  (block.saveExtraState!() as { inputs: { name: string }[] }).inputs.map((input) => input.name);

beforeEach(() => {
  registerBlocks();
  Blockly.setLocale(En as unknown as Record<string, string>);
  workspace = new Blockly.Workspace();
  // jsdom has no showModal: the window opens without it.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll('dialog, .name-note').forEach((each) => each.remove());
  workspace.dispose();
});

describe('a name typed on a block', () => {
  it('leaves an input its old name everywhere when the text gives none', () => {
    const block = defineBlock();
    const field = block.getField('INPUT_i1') as unknown as FieldInside & Blockly.Field;
    expect(field).toBeInstanceOf(FieldName);
    // As Blockly does it, letter by letter: each is a name until the word is Python's.
    field.isBeingEdited_ = true;
    field.valueWhenEditorWasOpened_ = 'x';
    for (const typed of ['l', 'lo', 'lon']) {
      field.setValue(typed);
      expect(inputsOf(block)).toEqual([typed, 'y']);
    }
    field.setValue('long');
    expect(field.getValue()).toBe('x');
    expect(inputsOf(block)).toEqual(['x', 'y']);
    field.setValue('y');
    expect([field.getValue(), ...inputsOf(block)]).toEqual(['x', 'x', 'y']);
    field.isBeingEdited_ = false;
  });

  it('loads and saves as Blockly’s own field did', () => {
    const block = defineBlock();
    expect(Blockly.serialization.blocks.save(block)).toMatchObject({
      type: FUNCTION_BLOCKS.define,
      fields: { NAME: 'step', INPUT_i1: 'x', INPUT_i2: 'y' },
    });
    block.setFieldValue('หมุน', 'NAME');
    expect(block.getFieldValue('NAME')).toBe('step');
    block.setFieldValue('Dance!', 'NAME');
    expect(block.getFieldValue('NAME')).toBe('Dance');
  });
});

describe('a name asked for in a window (a phone)', () => {
  /** Opens the window as Blockly does on a phone. */
  function ask() {
    const block = defineBlock();
    const field = block.getField('NAME')!;
    vi.spyOn(
      Blockly.FieldTextInput.prototype as unknown as FieldInside,
      'showEditor_',
    ).mockImplementation(function (this: unknown) {
      const own = this as Blockly.Field;
      Blockly.dialog.prompt(Blockly.Msg.CHANGE_VALUE_TITLE!, own.getText(), (text) => {
        if (text !== null) own.setValue(text);
      });
    });
    (field as unknown as FieldInside).showEditor_();
    const dialog = document.querySelector('dialog')!;
    const input = dialog.querySelector('input')!;
    return {
      dialog,
      input,
      field,
      note: () => dialog.querySelector<HTMLElement>('[data-testid=name-note]')!,
      /** Whether the window closes with this button. */
      press: (name: 'Confirm' | 'Cancel') => {
        const submit = new SubmitEvent('submit', {
          cancelable: true,
          submitter: dialog.querySelector<HTMLElement>(`.blocklyDialog${name}Button`),
        });
        return input.form!.dispatchEvent(submit);
      },
    };
  }

  it('has the note under the box, and the old name selected', () => {
    const { input, note } = ask();
    expect(input.nextElementSibling?.contains(note())).toBe(true);
    expect(note().textContent).toBe('English letters, like go_forward');
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4]);
  });

  it('stays open on OK with a name that cannot be, and says why', () => {
    const { input, note, press } = ask();
    input.value = 'เดินหน้า';
    expect(press('Confirm')).toBe(false);
    expect(note().dataset.tone).toBe('bad');
    input.value = '';
    expect(press('Confirm')).toBe(false);
    input.value = 'go_forward';
    expect(press('Confirm')).toBe(true);
    input.value = 'เดินหน้า';
    expect(press('Cancel')).toBe(true);
  });

  it('gives the block the name, and takes the note away', () => {
    const { dialog, input, field } = ask();
    input.value = 'go_forward';
    dialog.returnValue = 'ok';
    dialog.dispatchEvent(new Event('close'));
    expect(field.getValue()).toBe('go_forward');
    expect(document.querySelector('.name-note')).toBeNull();
  });
});

// ./name-field.ts builds on parts of Blockly's text field that are protected, and on its window's
// classes. When an upgrade renames any of them, the note would not come: this test says so first.
describe('Blockly, as the name field uses it', () => {
  it('still has the text field’s parts', () => {
    const field = Blockly.FieldTextInput.prototype as unknown as Record<string, unknown>;
    for (const part of [
      'showEditor_',
      'widgetDispose_',
      'onHtmlInputKeyDown_',
      'resizeEditor_',
      'doValueInvalid_',
    ]) {
      expect(typeof field[part], part).toBe('function');
    }
    // On a phone it opens a window, and in the block the text is in htmlInput_.
    expect(String(field.showEditor_)).toContain('showPromptEditor');
    expect(String(field.showInlineEditor)).toContain('htmlInput_');
    expect(String(field.bindInputEvents_)).toContain('onHtmlInputKeyDown_');
    expect(String(field.widgetDispose_)).toContain('isBeingEdited_');
  });

  it('still names its window’s parts', () => {
    Blockly.dialog.prompt('Name:', 'x', vi.fn());
    const dialog = document.querySelector('dialog.blocklyDialog')!;
    expect(dialog.querySelector('form input')).not.toBeNull();
    expect(dialog.querySelector('button.blocklyDialogCancelButton')).not.toBeNull();
    expect(dialog.querySelector('button.blocklyDialogConfirmButton')).not.toBeNull();
  });
});
