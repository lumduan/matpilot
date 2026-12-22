/**
 * What a run keeps of what its program printed and what its hub did, within limits. A program that
 * prints without stopping, or prints one endless line, would otherwise fill the browser tab's
 * memory: first in the run's worker, then in the message to the page, and then in the page itself.
 * The limits are far above what the levels and a child's own programs come to; `cut` says when a
 * run went over one, and the page tells the person who ran it.
 */
import type { SimEvent } from './runner';

/** The most printed lines a run keeps, and the most changes of the hub's light, display, sound. */
export const MAX_PRINTED = 20_000;
/** The most characters of one printed line, or of any other text a run keeps. */
export const MAX_TEXT = 2_000;
/** The most characters of all the printed lines together, and of all the hub's changes together. */
export const MAX_ALL_TEXT = 2_000_000;

/** A line's bytes: enough for more than MAX_TEXT characters, whatever they are, in UTF-8. */
const LINE_BYTES = 3 * MAX_TEXT + 3;
const NEWLINE = 10;
const HUB_KINDS: ReadonlySet<string> = new Set<SimEvent['kind']>(['light', 'display', 'sound']);

/**
 * A text of at most `size` characters: a longer one is cut and ends with '…'. The cut text is a
 * new string: a plain `slice` may keep the whole long one in memory behind it.
 */
export function shorten(text: string, size = MAX_TEXT): string {
  if (text.length <= size) return text;
  // Not in the middle of a character of two halves (an emoji).
  const cut = /[\uD800-\uDBFF]/.test(text[size - 2]!) ? size - 2 : size - 1;
  return ` ${text.slice(0, cut)}…`.slice(1);
}

/** How much of one kind of output is kept: its count, and its characters. */
class Room {
  private count = 0;
  private characters = 0;

  /** Whether there is room for this text too; once there is not, there is none for the rest. */
  take(text: string): boolean {
    this.count += 1;
    this.characters += text.length;
    return !this.isFull();
  }

  isFull(): boolean {
    return this.count > MAX_PRINTED || this.characters > MAX_ALL_TEXT;
  }
}

export class RunOutput {
  readonly events: SimEvent[] = [];
  /** Something was left out: a line, the end of a long line, or a change of the hub's. */
  cut = false;

  private readonly printed = new Room();
  private readonly hub = new Room();
  private readonly line = new Uint8Array(LINE_BYTES);
  private lineLength = 0;

  /** `now`: the run's virtual time, ms. */
  constructor(private readonly now: () => number) {}

  /**
   * Bytes the program printed. A line is kept once it ends, as the hub's monitor shows it; its
   * bytes past LINE_BYTES are not kept even until then.
   */
  readonly print = (bytes: Uint8Array): void => {
    for (const byte of bytes) {
      if (byte === NEWLINE) this.endLine();
      else if (this.lineLength < LINE_BYTES) this.line[this.lineLength++] = byte;
    }
  };

  private endLine(): void {
    const bytes = this.line.subarray(0, this.lineLength);
    this.lineLength = 0;
    if (this.printed.isFull()) this.cut = true;
    else this.keep(this.printed, 'print', new TextDecoder().decode(bytes));
  }

  /** The hub's light, display or speaker did something. */
  readonly hubEvent = (kind: string, text: string): void => {
    if (HUB_KINDS.has(kind)) this.keep(this.hub, kind as SimEvent['kind'], text);
  };

  private keep(room: Room, kind: SimEvent['kind'], long: string): void {
    const text = shorten(long);
    if (text !== long) this.cut = true;
    if (room.take(text)) this.events.push({ t: this.now(), kind, text });
    else this.cut = true;
  }
}
