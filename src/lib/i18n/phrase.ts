/**
 * Words built by framework-agnostic code (ADR 0029, D5 step 4): a key of the word tables with
 * its slots, so a page can say them in the language shown while the code keeps its English (the
 * Bluetooth and USB errors, the compatibility checks, the hardware test's steps, the offline
 * button). A slot's value may itself be a phrase, or a list of them, said in the same language.
 */
import { EN, type WordKey } from './en';
import { translate, type Words } from './words';

/** A slot's value: words as they are, a phrase, or a list (joined with ", "). */
export type PhraseValue = string | number | Phrase | readonly (string | Phrase)[];

export interface Phrase {
  readonly key: WordKey;
  readonly values?: Readonly<Record<string, PhraseValue>>;
}

/** A phrase of a key and its slots' values. */
export const phrase = (key: WordKey, values?: Readonly<Record<string, PhraseValue>>): Phrase =>
  values === undefined ? { key } : { key, values };

/** Whether a text is a key of the word tables, for keys made from data (a device's type id). */
export const isWordKey = (key: string): key is WordKey => Object.hasOwn(EN, key);

const isPhrase = (value: PhraseValue): value is Phrase =>
  typeof value === 'object' && !Array.isArray(value);

/** A phrase in the language of `words` (from `useWords()`, or `wordsFor(locale)`). */
export function sayPhrase(words: Words, said: Phrase): string {
  const one = (value: string | Phrase) =>
    typeof value === 'string' ? value : sayPhrase(words, value);
  const values: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(said.values ?? {})) {
    if (typeof value === 'string' || typeof value === 'number') values[name] = value;
    else if (isPhrase(value)) values[name] = sayPhrase(words, value);
    else values[name] = value.map(one).join(', ');
  }
  return words(said.key, values);
}

const ENGLISH: Words = (key, values) => translate('en', key, values);

/** A phrase in English: what the code has always said, which its tests and reports read. */
export const english = (said: Phrase): string => sayPhrase(ENGLISH, said);
