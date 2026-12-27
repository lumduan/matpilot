/**
 * The note that says why a name is not what a child typed (2026-12-27). Until then Blockly put
 * the old name back without a word: a child who typed “เดินหน้า” on a block of their own saw
 * “my_function” again, and “Dance!” became “Dance” by itself.
 *
 * The note comes while the name is typed, when the child still sees their own text:
 *
 * - no name can come of it (`NameCheck.ok` false): what a name is made of, with one that works, or
 *   who has the name already, with a button that takes one like it (`my_long` for `long`);
 * - a name comes of it, but another one: which, and why.
 *
 * It waits a moment, so that a word on its way (`for` in `forward`) shows nothing, and it never
 * comes for a name that is simply right. It speaks the language the site shows, whatever language
 * the blocks are in, as the help cards do. The names in it look like a name on a block. A screen
 * reader hears it when the typing stops. When the child is quicker than the note, it still comes, for
 * a while, beside the block.
 *
 * ./name-field.ts puts it beside the block, or in Blockly's own window on a phone.
 */
import { currentLocale } from '../i18n/store';
import { wordsFor, type WordKey } from '../i18n/words';
import { checkName, type NameCheck, type NameRules } from './name-check';

/** A name on its way is left alone this long before the note comes. */
export const NOTE_AFTER_MS = 400;
/** A screen reader hears the note once nothing was typed for this long. */
export const SAY_AFTER_MS = 700;
/** Long enough after the reader was emptied for it to hear the same words again. */
const SAY_AT_ONCE_MS = 50;
/** How long the note stays after the child went on to something else. */
export const STAYS_FOR_MS = 9000;
/** How often it looks where the block is meanwhile (scrolled, moved, gone). */
const FOLLOW_MS = 150;

/** `hint`: before anything went wrong; `bad`: no name comes of it; `change`: another one does. */
export type NoteTone = 'hint' | 'bad' | 'change';

export interface NoteLine {
  readonly key: WordKey;
  readonly values: Readonly<Record<string, string | number>>;
}

export interface NoteWords {
  readonly tone: NoteTone;
  readonly lines: readonly NoteLine[];
  /** A name to take with one press. */
  readonly offer: string | null;
}

/** What the note says of a name, or `null` when there is nothing to say. */
export function noteOf(check: NameCheck, rules: NameRules): NoteWords | null {
  const say = (
    tone: NoteTone,
    key: WordKey,
    values: NoteLine['values'],
    offer?: string | null,
  ) => ({
    tone,
    lines: [{ key, values }],
    offer: offer ?? null,
  });
  const { example } = rules;
  if (!check.ok) {
    const name = check.wanted;
    switch (check.why) {
      case 'letters':
        return say('bad', 'names.letters', { example });
      case 'start':
        return say('bad', 'names.start', { example });
      case 'reserved':
        return say('bad', 'names.reserved', { name }, check.offer);
      case 'taken':
        return say('bad', 'names.taken', { name }, check.offer);
    }
  }
  const { name } = check;
  switch (check.why) {
    case null:
      return null;
    case 'letters':
      return say('change', 'names.willLetters', { name });
    case 'start':
      return say('change', 'names.willStart', { name });
    case 'spaces':
      return say('change', 'names.will', { name });
    case 'long':
      return say('change', 'names.willLong', { name, n: rules.maxLength });
    case 'taken':
      return say('change', 'names.willTaken', { taken: check.wanted, name });
  }
}

/** Marks where a name is in a line, so that it can look like a name on a block. */
const MARK = '\u0001';

/** A line in parts, the names in it apart: `[text, isName]`. */
export function partsOf(line: NoteLine): [string, boolean][] {
  const values = Object.fromEntries(
    Object.entries(line.values).map(([slot, value]) => [
      slot,
      typeof value === 'string' ? `${MARK}${value}${MARK}` : value,
    ]),
  );
  return wordsFor(currentLocale())(line.key, values)
    .split(MARK)
    .map((text, index): [string, boolean] => [text, index % 2 === 1])
    .filter(([text]) => text !== '');
}

/** The whole note as a screen reader says it. */
const spoken = (words: NoteWords) =>
  words.lines
    .map((line) =>
      partsOf(line)
        .map(([text]) => text)
        .join(''),
    )
    .join(' ');

const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag);
  made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
};

/** The note's picture, in the text's colour (no emoji, as Icon.tsx): a "!" in its triangle for a
 * name that cannot be, an arrow for one that becomes another. */
function picture(tone: NoteTone): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('class', 'name-note-picture');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    tone === 'bad' ? 'M8 1.9 14.6 13.6H1.4zM8 6.2v3.6M8 11.6v.2' : 'M2 8h11M9 4l4 4-4 4',
  );
  svg.append(path);
  return svg;
}

export interface NameNoteOptions {
  /** The box the name is typed into. */
  readonly input: HTMLInputElement;
  /** Where the note goes in the page. */
  readonly put: (note: HTMLElement) => void;
  readonly rules: () => NameRules;
  /** Moves the card beside its block; `false` when the block is not to be seen. */
  readonly place?: (card: HTMLElement) => boolean;
  /**
   * In a window of its own: what a name is made of stands there from the start, so a child reads
   * it before typing, and OK does not move when the note takes its place.
   */
  readonly hint?: boolean;
}

export interface NameNote {
  /** What becomes of the text in the box now. */
  check(): NameCheck;
  /** Puts the note in its place again (the block moved or grew). */
  place(): void;
  /** Enter, or OK, on a text no name comes of: says so at once. */
  insist(): void;
  /**
   * The child went on to something else. The note stays for a while, then goes: when the name is
   * still `old`, to say so; when it became another (`null`), only if there was no time to say it.
   */
  leave(old: string | null): void;
  close(): void;
}

let last = 0;
let open: NameNote | null = null;

/** Watches a name being typed, from now until `close` (or `leave`). One at a time. */
export function watchName(options: NameNoteOptions): NameNote {
  open?.close();
  const { input } = options;
  const started = input.value;
  const root = make('div', 'name-note');
  root.dataset.where = options.place ? 'block' : 'window';
  const card = make('div', 'name-note-card');
  card.dataset.testid = 'name-note';
  card.id = `name-note-${(last += 1)}`;
  card.hidden = true;
  // Read as it changes, once the typing stops; there from the start, or nothing hears it.
  const reader = make('span', 'visually-hidden');
  reader.setAttribute('role', 'status');
  root.append(card, reader);
  options.put(root);
  input.setAttribute('aria-describedby', card.id);

  let showing: string | null = null;
  let waiting = 0;
  let saying = 0;
  let following = 0;
  let going = 0;

  const check = () => checkName(input.value, options.rules());

  const read = (text: string, after: number) => {
    window.clearTimeout(saying);
    saying = window.setTimeout(() => {
      reader.textContent = text;
    }, after);
  };

  /** Takes the offered name: into the box, as if it were typed. */
  const take = (name: string) => {
    input.value = name;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus({ preventScroll: true });
    input.setSelectionRange(name.length, name.length);
  };

  const draw = (words: NoteWords | null) => {
    window.clearTimeout(waiting);
    waiting = 0;
    const text = words ? spoken(words) : '';
    const state = words ? `${words.tone} ${text} ${words.offer ?? ''}` : '';
    if (state === showing) return;
    showing = state;
    card.hidden = words === null;
    card.replaceChildren();
    if (!words) {
      read('', 0);
      return;
    }
    root.lang = currentLocale();
    card.dataset.tone = words.tone;
    const lines = make('div', 'name-note-lines');
    for (const line of words.lines) {
      const paragraph = make('p', 'name-note-line');
      for (const [part, isName] of partsOf(line)) {
        if (!isName) paragraph.append(part);
        else {
          const name = make('bdi', 'name-note-name', part);
          name.lang = 'en';
          name.translate = false;
          paragraph.append(name);
        }
      }
      lines.append(paragraph);
    }
    if (words.tone !== 'hint') card.append(picture(words.tone));
    card.append(lines);
    const { offer } = words;
    if (offer !== null) {
      const button = make(
        'button',
        'name-note-use',
        wordsFor(currentLocale())('names.use', { name: offer }),
      );
      button.type = 'button';
      button.dataset.testid = 'name-note-use';
      // The box keeps the focus: Blockly closes it when the focus goes.
      button.addEventListener('mousedown', (event) => event.preventDefault());
      button.addEventListener('click', () => take(offer));
      card.append(button);
    }
    if (words.tone !== 'hint') read(text, SAY_AFTER_MS);
    options.place?.(card);
  };

  /** What to say of the text now: nothing of the name the block has. */
  const words = (): NoteWords | null => {
    const rules = options.rules();
    return (
      (input.value === started ? null : noteOf(checkName(input.value, rules), rules)) ??
      (options.hint
        ? {
            tone: 'hint',
            lines: [{ key: 'names.letters', values: { example: rules.example } }],
            offer: null,
          }
        : null)
    );
  };

  const look = () => {
    const now = words();
    // Nothing to say, or there is a note already: at once. A new one waits a moment.
    if (now === null || now.tone === 'hint' || (!card.hidden && card.dataset.tone !== 'hint')) {
      draw(now);
      if (now !== null) options.place?.(card);
    } else if (waiting === 0) {
      waiting = window.setTimeout(() => draw(words()), NOTE_AFTER_MS);
    }
  };

  const note: NameNote = {
    check,
    place: () => {
      if (!card.hidden) options.place?.(card);
    },
    insist() {
      const words = noteOf(check(), options.rules());
      if (!words) return;
      draw(words);
      // Read again, and seen again, though it says the same.
      reader.textContent = '';
      read(spoken(words), SAY_AT_ONCE_MS);
      card.classList.remove('name-note-nudge');
      void card.offsetWidth;
      card.classList.add('name-note-nudge');
    },
    leave(old) {
      const rules = options.rules();
      const why = noteOf(check(), rules);
      const seen = !card.hidden && card.dataset.tone !== 'hint';
      if (old === null && (seen || why?.tone !== 'change')) {
        note.close();
        return;
      }
      const still: readonly NoteLine[] =
        old === null ? [] : [{ key: 'names.still', values: { name: old } }];
      const words: NoteWords = {
        tone: old === null ? 'change' : 'bad',
        lines: [...still, ...(why?.lines ?? [])],
        offer: null,
      };
      input.removeEventListener('input', look);
      draw(words);
      read(spoken(words), SAY_AT_ONCE_MS);
      following = window.setInterval(() => {
        if (options.place?.(card) === false) note.close();
      }, FOLLOW_MS);
      going = window.setTimeout(() => note.close(), STAYS_FOR_MS);
      // The press that left the name is over: the next one, anywhere, puts the note away.
      document.addEventListener('pointerdown', note.close, { capture: true, once: true });
    },
    close() {
      for (const timer of [waiting, saying, going]) window.clearTimeout(timer);
      window.clearInterval(following);
      document.removeEventListener('pointerdown', note.close, { capture: true });
      input.removeEventListener('input', look);
      input.removeAttribute('aria-describedby');
      root.remove();
      if (open === note) open = null;
    },
  };
  open = note;
  input.addEventListener('input', look);
  look();
  return note;
}
