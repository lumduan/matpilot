// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseLocaleHere, resetLocaleStore } from '../i18n/store';
import type { NameRules } from './name-check';
import {
  NOTE_AFTER_MS,
  SAY_AFTER_MS,
  STAYS_FOR_MS,
  watchName,
  type NameNote,
  type NameNoteOptions,
} from './name-note';
import { registerBlocks } from './register';

const RULES: NameRules = {
  maxLength: 30,
  free: (name) => (name === 'go' ? 'go2' : name),
  taken: 'numbered',
  example: 'names.exampleBlock',
};

let input: HTMLInputElement;
let note: NameNote;

function start(options: Partial<NameNoteOptions> = {}) {
  input = document.createElement('input');
  input.value = 'my_function';
  document.body.append(input);
  note = watchName({
    input,
    rules: () => RULES,
    put: (each) => document.body.append(each),
    place: () => true,
    ...options,
  });
}

const type = (text: string) => {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const card = () => document.querySelector<HTMLElement>('[data-testid=name-note]');
const shown = () => (card()?.hidden === false ? card()!.textContent : null);
const heard = () => document.querySelector('[role=status]')?.textContent;

beforeAll(() => registerBlocks());

beforeEach(() => {
  vi.useFakeTimers();
  resetLocaleStore();
  chooseLocaleHere('en');
});

afterEach(() => {
  note.close();
  input.remove();
  vi.useRealTimers();
});

describe('the note about a name', () => {
  it('says nothing is in the box, with a name that could be, and a screen reader hears it', () => {
    start();
    expect(shown()).toBeNull();
    type(' ');
    expect(shown()).toBeNull();
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('Any name you like, such as go forward');
    expect(card()!.dataset.tone).toBe('bad');
    expect(card()!.querySelector('.name-note-name')?.textContent).toBe('go forward');
    expect(input.getAttribute('aria-describedby')).toBe(card()!.id);
    expect(heard()).toBe('');
    vi.advanceTimersByTime(SAY_AFTER_MS);
    expect(heard()).toBe('Any name you like, such as go forward');
  });

  it('says nothing of a name in Thai, with a space or of Python’s own: each is a name', () => {
    start();
    for (const text of ['เดินหน้า', 'turn left', 'Dance!', '2 steps', 'long', 'まえ']) {
      type(text);
      vi.advanceTimersByTime(NOTE_AFTER_MS * 2);
      expect(shown(), text).toBeNull();
      expect(note.check(), text).toMatchObject({ ok: true, name: text });
    }
  });

  it('speaks the site’s language', () => {
    chooseLocaleHere('th');
    start();
    type('');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('ตั้งชื่อได้ตามใจคุณ เช่น เดินหน้า');
    expect(document.querySelector<HTMLElement>('.name-note')!.lang).toBe('th');
  });

  it('says nothing of a word on its way, nor of a name that is right', () => {
    start();
    type('go');
    vi.advanceTimersByTime(NOTE_AFTER_MS - 1);
    type('going');
    vi.advanceTimersByTime(NOTE_AFTER_MS * 2);
    expect(shown()).toBeNull();
    type('my_function');
    vi.advanceTimersByTime(NOTE_AFTER_MS * 2);
    expect(shown()).toBeNull();
    expect(note.check()).toMatchObject({ ok: true });
  });

  it('goes as soon as the name is right', () => {
    start();
    type('go');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).not.toBeNull();
    type('walk');
    expect(shown()).toBeNull();
  });

  it('offers an input a name that is free: a press puts it in the box', () => {
    const free = (name: string) => (name === 'speed' ? 'speed2' : name);
    start({ rules: () => ({ ...RULES, free, taken: 'refused' }) });
    type('speed');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('This block already has speed.Use speed2');
    const button = card()!.querySelector('button')!;
    // The box keeps the focus, or Blockly would close it before the press.
    expect(button.dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))).toBe(false);
    const typed = vi.fn();
    input.addEventListener('input', typed);
    button.click();
    expect(input.value).toBe('speed2');
    expect(typed).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(input);
    expect(shown()).toBeNull();
  });

  it('says what the name will be: taken, or cut', () => {
    start();
    for (const [text, words] of [
      ['go', 'go is taken, so this one is go2.'],
      ['x'.repeat(31), `The name becomes ${'x'.repeat(30)}. 30 letters at most.`],
    ] as const) {
      type(text);
      vi.advanceTimersByTime(NOTE_AFTER_MS);
      expect(shown(), text).toBe(words);
      expect(card()!.dataset.tone).toBe('change');
      expect(note.check().ok).toBe(true);
    }
  });

  it('says it at once on Enter, and again on the next', () => {
    start();
    type('');
    note.insist();
    expect(shown()).toBe('Any name you like, such as go forward');
    vi.advanceTimersByTime(100);
    expect(heard()).toBe('Any name you like, such as go forward');
    note.insist();
    expect(heard()).toBe('');
    vi.advanceTimersByTime(100);
    expect(heard()).toBe('Any name you like, such as go forward');
  });

  it('says the name is still the old one after the child went on, for a while', () => {
    start();
    type(' ');
    note.leave('my_function');
    expect(card()!.querySelectorAll('p')).toHaveLength(2);
    expect(shown()).toBe('The name is still my_function.Any name you like, such as go forward');
    vi.advanceTimersByTime(STAYS_FOR_MS - 1);
    expect(shown()).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(card()).toBeNull();
  });

  it('says what the name became when the child was quicker than the note', () => {
    start();
    type('go');
    note.leave(null);
    expect(shown()).toBe('go is taken, so this one is go2.');
    vi.advanceTimersByTime(STAYS_FOR_MS);
    expect(card()).toBeNull();
    // Seen already, or a name that is right: nothing stays.
    for (const [text, waits] of [
      ['go', NOTE_AFTER_MS],
      ['walk', 0],
    ] as const) {
      start();
      type(text);
      vi.advanceTimersByTime(waits);
      note.leave(null);
      expect(card(), text).toBeNull();
    }
  });

  it('goes with the next press, and when its block is not to be seen', () => {
    start();
    type(' ');
    note.leave('my_function');
    document.dispatchEvent(new Event('pointerdown'));
    expect(card()).toBeNull();
    let seen = true;
    start({ place: () => seen });
    type(' ');
    note.leave('my_function');
    vi.advanceTimersByTime(1000);
    expect(shown()).not.toBeNull();
    seen = false;
    vi.advanceTimersByTime(1000);
    expect(card()).toBeNull();
  });

  it('keeps its room in a window: a name that could be stands there from the start', () => {
    start({ place: undefined, hint: true });
    expect(shown()).toBe('Any name you like, such as go forward');
    expect(card()!.dataset.tone).toBe('hint');
    type('walk');
    expect(card()!.dataset.tone).toBe('hint');
    type('');
    expect(card()!.dataset.tone).toBe('hint');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(card()!.dataset.tone).toBe('bad');
    expect(shown()).toBe('Any name you like, such as go forward');
  });

  it('is one at a time, and leaves nothing behind', () => {
    start();
    const first = input;
    start();
    expect(document.querySelectorAll('.name-note')).toHaveLength(1);
    expect(first.hasAttribute('aria-describedby')).toBe(false);
    first.remove();
    note.close();
    expect(document.querySelectorAll('.name-note')).toHaveLength(0);
  });
});
