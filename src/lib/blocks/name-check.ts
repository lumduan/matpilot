/**
 * What becomes of a name as it is typed on a block: a block of your own, or one of its inputs
 * (./functions.ts). Any text is a name, in any language, as the child typed it: what Python calls
 * it is worked out elsewhere (./function-names.ts, docs/adr/0046-names-in-any-language.md). So only
 * three things can stand in its way: nothing was typed, it is too long, or another has it.
 *
 * `checkName` gives the name a text makes, or none, and why it is not simply what was typed. The
 * fields' validators take their answer from it and the note beside the block its words
 * (./name-note.ts), so the two cannot disagree.
 *
 * Pure: no DOM.
 */
import type { WordKey } from '../i18n/words';
import { cleanOwnName } from './own-name';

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
  /** A name to show, in the language the site shows. */
  readonly example: WordKey;
}

/** Why a text gives no name: the block keeps the one it had. */
export type NameRefusal =
  /** Nothing to read in it. */
  | 'empty'
  /** Another input of the block has it. */
  | 'taken';

/** Why the name is not what was typed. */
export type NameChange =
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
      /** The name that cannot be used ('' when there is none). */
      readonly wanted: string;
      /** One like it that can. */
      readonly offer: string | null;
    };

export function checkName(text: string, rules: NameRules): NameCheck {
  const wanted = cleanOwnName(text, rules.maxLength);
  if (wanted === '') return { ok: false, why: 'empty', wanted, offer: null };
  const name = rules.free(wanted);
  if (name !== wanted) {
    return rules.taken === 'refused'
      ? { ok: false, why: 'taken', wanted, offer: name }
      : { ok: true, name, why: 'taken', wanted };
  }
  const cut = wanted !== cleanOwnName(text, Infinity);
  return { ok: true, name, why: cut ? 'long' : null, wanted };
}
