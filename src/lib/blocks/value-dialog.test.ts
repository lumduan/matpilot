// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGLISH_HELP, setBlockHelpTexts } from './help/texts';
import { fitValueDialog, installValueDialog } from './value-dialog';

/** Blockly's prompt, open: its box, its words and its buttons. */
function opened() {
  const dialog = document.querySelector<HTMLDialogElement>('dialog.blocklyDialog')!;
  const text = (selector: string) => dialog.querySelector(selector)?.textContent;
  return {
    dialog,
    input: dialog.querySelector('input')!,
    asks: text('.blocklyDialogPrompt'),
    ok: text('.blocklyDialogConfirmButton'),
    cancel: text('.blocklyDialogCancelButton'),
  };
}

const selected = (input: HTMLInputElement) =>
  input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0);

beforeEach(() => {
  Blockly.setLocale(En as unknown as Record<string, string>);
  // jsdom has no showModal: the window opens without it.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  installValueDialog();
});

afterEach(() => {
  document.querySelectorAll('dialog').forEach((dialog) => dialog.remove());
  setBlockHelpTexts(null);
});

describe('the window that asks for a value on a phone', () => {
  it('has the old value selected, so what is typed takes its place', () => {
    Blockly.dialog.prompt(Blockly.Msg.CHANGE_VALUE_TITLE!, 'done', vi.fn());
    expect(selected(opened().input)).toBe('done');
    expect(opened().input.type).toBe('text');
  });

  it('asks for a number with the numbers’ keyboard', () => {
    Blockly.dialog.prompt(Blockly.Msg.CHANGE_VALUE_TITLE!, '100', vi.fn());
    const { dialog, input } = opened();
    const select = vi.spyOn(input, 'select');
    fitValueDialog(dialog, true, true);
    expect(input.type).toBe('number');
    expect(input.value).toBe('100');
    expect(input.step).toBe('any');
    expect(input.form!.noValidate).toBe(true);
    expect(select).toHaveBeenCalledOnce();
  });

  it('speaks the site’s language, and leaves a name’s own question to the blocks', () => {
    setBlockHelpTexts({
      ...ENGLISH_HELP,
      lang: 'th',
      labels: { ...ENGLISH_HELP.labels, change: 'เปลี่ยนค่า:', ok: 'ตกลง', cancel: 'ยกเลิก' },
    });
    Blockly.dialog.prompt(Blockly.Msg.CHANGE_VALUE_TITLE!, '100', vi.fn());
    expect(opened()).toMatchObject({ asks: 'เปลี่ยนค่า:', ok: 'ตกลง', cancel: 'ยกเลิก' });
    opened().dialog.remove();
    Blockly.dialog.prompt('New variable name:', '', vi.fn());
    expect(opened()).toMatchObject({ asks: 'New variable name:', ok: 'ตกลง' });
  });

  it('gives Blockly the answer, and is there again for the next one', () => {
    for (const typed of ['450', '-90']) {
      const answer = vi.fn();
      Blockly.dialog.prompt(Blockly.Msg.CHANGE_VALUE_TITLE!, '100', answer);
      const { dialog, input } = opened();
      expect(selected(input)).toBe('100');
      input.value = typed;
      dialog.returnValue = 'ok';
      dialog.dispatchEvent(new Event('close'));
      expect(answer).toHaveBeenCalledWith(typed);
    }
  });
});

// ./value-dialog.ts wraps FieldNumber's showEditor_, inside which Blockly opens the window on a
// phone, and reads the window's parts by their classes. When an upgrade renames any of them, the
// window goes back to Blockly's own: this test says so first.
describe('Blockly, as the window uses it', () => {
  it('still opens it from a number field’s showEditor_, with modalInputs on by default', () => {
    const field = Blockly.FieldNumber.prototype as unknown as Record<string, unknown>;
    expect(typeof field.showEditor_).toBe('function');
    const input = Blockly.FieldTextInput.prototype as unknown as Record<string, unknown>;
    expect(String(input.showEditor_)).toContain('showPromptEditor');
    expect(String(input.showPromptEditor)).toContain('CHANGE_VALUE_TITLE');
    expect(new Blockly.Options({}).modalInputs).toBe(true);
  });

  it('still names its parts', () => {
    Blockly.dialog.prompt('Name:', 'x', vi.fn());
    const { dialog, input, asks, ok, cancel } = opened();
    expect(input.classList.contains('blocklyDialogInput')).toBe(true);
    expect(dialog.querySelector('.blocklyDialogButtonRow')).not.toBeNull();
    expect([asks, ok, cancel]).toEqual(['Name:', 'OK', 'Cancel']);
  });
});
