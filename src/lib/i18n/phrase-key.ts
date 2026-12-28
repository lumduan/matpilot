/**
 * Making a phrase (./phrase.ts), without the word tables: code that runs where the tables must not
 * be, as the simulation's Web Worker (src/lib/sim/runner.ts), imports it from here. The page says
 * the phrase, with `sayPhrase` from ./phrase.ts.
 */
import type { WordKey } from './en';

/** A slot's value: words as they are, a phrase, or a list (joined with ", "). */
export type PhraseValue = string | number | Phrase | readonly (string | Phrase)[];

export interface Phrase {
  readonly key: WordKey;
  readonly values?: Readonly<Record<string, PhraseValue>>;
  /** Said with a small first letter: a name (“Large motor”) inside a sentence. */
  readonly small?: true;
}

/** A phrase of a key and its slots' values. */
export const phrase = (key: WordKey, values?: Readonly<Record<string, PhraseValue>>): Phrase =>
  values === undefined ? { key } : { key, values };
