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
  example: 'go_forward',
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
  it('says why a name in Thai cannot be, with one that can, and a screen reader hears it', () => {
    start();
    expect(shown()).toBeNull();
    type('เดินหน้า');
    expect(shown()).toBeNull();
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('English letters, like go_forward');
    expect(card()!.dataset.tone).toBe('bad');
    expect(card()!.querySelector('.name-note-name')?.textContent).toBe('go_forward');
    expect(input.getAttribute('aria-describedby')).toBe(card()!.id);
    expect(heard()).toBe('');
    vi.advanceTimersByTime(SAY_AFTER_MS);
    expect(heard()).toBe('English letters, like go_forward');
  });

  it('speaks the site’s language', () => {
    chooseLocaleHere('th');
    start();
    type('เดินหน้า');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('ใช้ตัวอักษรภาษาอังกฤษ เช่น go_forward');
    expect(document.querySelector<HTMLElement>('.name-note')!.lang).toBe('th');
  });

  it('says nothing of a word on its way, nor of a name that is right', () => {
    start();
    type('for');
    vi.advanceTimersByTime(NOTE_AFTER_MS - 1);
    type('form');
    vi.advanceTimersByTime(NOTE_AFTER_MS * 2);
    expect(shown()).toBeNull();
    type('my_function');
    vi.advanceTimersByTime(NOTE_AFTER_MS * 2);
    expect(shown()).toBeNull();
    expect(note.check()).toMatchObject({ ok: true });
  });

  it('goes as soon as the name is right', () => {
    start();
    type('เดิน');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).not.toBeNull();
    type('walk');
    expect(shown()).toBeNull();
  });

  it('offers a name instead of one Python uses: a press puts it in the box', () => {
    start();
    type('long');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(shown()).toBe('Python or the hub already uses long.Use my_long');
    const button = card()!.querySelector('button')!;
    // The box keeps the focus, or Blockly would close it before the press.
    expect(button.dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))).toBe(false);
    const typed = vi.fn();
    input.addEventListener('input', typed);
    button.click();
    expect(input.value).toBe('my_long');
    expect(typed).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(input);
    expect(shown()).toBeNull();
  });

  it('says what the name will be: taken, letters gone, spaces', () => {
    start();
    for (const [text, words] of [
      ['go', 'go is taken, so this one is go2.'],
      ['เดิน run', 'The name becomes run. English letters only.'],
      ['turn left', 'The name becomes turn_left.'],
      ['2 steps', 'The name becomes steps. It starts with a letter.'],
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
    type('เดิน');
    note.insist();
    expect(shown()).toBe('English letters, like go_forward');
    vi.advanceTimersByTime(100);
    expect(heard()).toBe('English letters, like go_forward');
    note.insist();
    expect(heard()).toBe('');
    vi.advanceTimersByTime(100);
    expect(heard()).toBe('English letters, like go_forward');
  });

  it('says the name is still the old one after the child went on, for a while', () => {
    start();
    type('เดิน');
    note.leave('my_function');
    expect(card()!.querySelectorAll('p')).toHaveLength(2);
    expect(shown()).toBe('The name is still my_function.English letters, like go_forward');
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
    type('เดิน');
    note.leave('my_function');
    document.dispatchEvent(new Event('pointerdown'));
    expect(card()).toBeNull();
    let seen = true;
    start({ place: () => seen });
    type('เดิน');
    note.leave('my_function');
    vi.advanceTimersByTime(1000);
    expect(shown()).not.toBeNull();
    seen = false;
    vi.advanceTimersByTime(1000);
    expect(card()).toBeNull();
  });

  it('keeps its room in a window: what a name is made of stands there from the start', () => {
    start({ place: undefined, hint: true });
    expect(shown()).toBe('English letters, like go_forward');
    expect(card()!.dataset.tone).toBe('hint');
    type('walk');
    expect(card()!.dataset.tone).toBe('hint');
    type('long');
    expect(card()!.dataset.tone).toBe('hint');
    vi.advanceTimersByTime(NOTE_AFTER_MS);
    expect(card()!.dataset.tone).toBe('bad');
    type('');
    expect(card()!.dataset.tone).toBe('bad');
    expect(shown()).toBe('English letters, like go_forward');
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
