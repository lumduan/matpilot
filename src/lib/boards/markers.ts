/**
 * The lines a program of this page prints for the page and not for the person: `@mpb`, the run's
 * own code, and words. The code is new for each run, so a program that prints such a line by
 * itself is not believed; it shows as what it is.
 */

/** A code for one run: letters and digits. */
export function newCode(random: () => number = Math.random): string {
  let code = '';
  while (code.length < 8) code += Math.floor(random() * 36).toString(36);
  return code;
}

/** Only letters and digits, so a code can stand inside Python's quotes. */
export const marker = (code: string): string => code.replaceAll(/[^a-z0-9]/gi, '');

export interface Sorted {
  /** What the person sees. */
  readonly text: string;
  /** The words of each marked line, in order. */
  readonly marked: readonly string[];
}

/**
 * Takes the marked lines out of a run's output as it arrives, in pieces cut anywhere. What may be
 * the beginning of one is held back until it is certain.
 */
export class MarkerFilter {
  #held = '';
  readonly #start: string;

  constructor(code: string) {
    this.#start = `\n@mpb ${marker(code)} `;
  }

  push(piece: string): Sorted {
    let rest = this.#held + piece;
    let text = '';
    const marked: string[] = [];
    for (;;) {
      const at = rest.indexOf(this.#start);
      if (at < 0) break;
      const end = rest.indexOf('\n', at + this.#start.length);
      if (end < 0) {
        this.#held = rest.slice(at);
        return { text: text + rest.slice(0, at), marked };
      }
      text += rest.slice(0, at);
      marked.push(rest.slice(at + this.#start.length, end));
      // The new line in front of the mark was the mark's own; the one behind it may begin the next.
      rest = rest.startsWith(this.#start, end) ? rest.slice(end) : rest.slice(end + 1);
    }
    // The longest end of what is left that could still grow into a mark.
    let keep = Math.min(rest.length, this.#start.length - 1);
    while (keep > 0 && !this.#start.startsWith(rest.slice(-keep))) keep -= 1;
    this.#held = rest.slice(rest.length - keep);
    return { text: text + rest.slice(0, rest.length - keep), marked };
  }

  /** What was held back when the run ended. */
  flush(): string {
    const held = this.#held;
    this.#held = '';
    return held;
  }
}
