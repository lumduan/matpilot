/**
 * What becomes of a name as it is typed on a block: a block of your own, or one of its inputs
 * (./functions.ts). Both become Python names, so a name keeps its English letters, digits and _
 * (`cleanPythonName`), starts with a letter, and is none of the names Python and the program
 * already use (`isReservedName`).
 *
 * `checkName` gives the name a text makes, or none, and why it is not simply what was typed. The
 * fields' validators take their answer from it and the note beside the block its words
 * (./name-note.ts), so the two cannot disagree.
 *
 * Pure: no DOM. What is allowed is decided in ./tabs.ts and ./functions.ts, not here.
 */
import { cleanPythonName, isReservedName } from './tabs';

/** The names a new name is among. */
export interface NameRules {
  readonly maxLength: number;
  /** The name itself when nothing else has it, or the next one that is free: `go2`. */
  readonly free: (name: string) => string;
  /**
   * What happens to a name that is taken: a block of your own gets the free one instead, an
   * input keeps the name it had.
   */
  readonly taken: 'numbered' | 'refused';
  /** A name that works, to show. */
  readonly example: string;
}

/** Why a text gives no name: the block keeps the one it had. */
export type NameRefusal =
  /** No English letter in it: a name in Thai, or nothing at all. */
  | 'letters'
  /** Only digits and _: a name starts with a letter. */
  | 'start'
  /** Python or the program already uses it. */
  | 'reserved'
  /** Another input of the block has it. */
  | 'taken';

/** Why the name is not what was typed. */
export type NameChange =
  /** Letters no name can have went. */
  | 'letters'
  /** The digits before the first letter went. */
  | 'start'
  /** Spaces became _. */
  | 'spaces'
  /** Cut at the longest a name may be. */
  | 'long'
  /** Taken, so it got a number. */
  | 'taken';

export type NameCheck =
  | {
      readonly ok: true;
      readonly name: string;
      readonly why: NameChange | null;
      /** The name that is taken, when it is. */
      readonly wanted: string;
    }
  | {
      readonly ok: false;
      readonly why: NameRefusal;
      /** The name that cannot be used, as Python would have it ('' when there is none). */
      readonly wanted: string;
      /** One like it that can. */
      readonly offer: string | null;
    };

/** Only what a name may hold, apart from its first letter: digits, _ and what becomes _. */
const NO_LETTER = /^[\d_\s-]+$/;

/** Why `name`, made from `text`, is not the text itself; `null` when it is. */
function changeOf(text: string, name: string, maxLength: number): NameChange | null {
  const typed = text.trim();
  if (typed === name) return null;
  const spaced = typed.replace(/[\s-]+/g, '_');
  if (/[^A-Za-z0-9_]/.test(spaced)) return 'letters';
  if (/^[^A-Za-z]/.test(spaced)) return 'start';
  return spaced.length > maxLength ? 'long' : 'spaces';
}

/** A name like one Python already uses, that nothing uses: `long` gives `my_long`. */
function offerFor(name: string, rules: NameRules): string | null {
  const offer = rules.free(`my_${name}`.slice(0, rules.maxLength));
  return isReservedName(offer) ? null : offer;
}

export function checkName(text: string, rules: NameRules): NameCheck {
  const wanted = cleanPythonName(text, rules.maxLength);
  if (wanted === '') {
    const why = NO_LETTER.test(text.trim()) ? 'start' : 'letters';
    return { ok: false, why, wanted, offer: null };
  }
  if (isReservedName(wanted)) {
    return { ok: false, why: 'reserved', wanted, offer: offerFor(wanted, rules) };
  }
  const name = rules.free(wanted);
  if (name !== wanted) {
    return rules.taken === 'refused'
      ? { ok: false, why: 'taken', wanted, offer: name }
      : { ok: true, name, why: 'taken', wanted };
  }
  return { ok: true, name, why: changeOf(text, name, rules.maxLength), wanted };
}
