/**
 * What a program says when a list block cannot do what it is told, such as "item 7" of a list of
 * three (ADR 0041, D4): the sentences its Python prints before it stops (./lists.ts), and reading
 * one back so the page can say it in the language shown.
 *
 * The Python is the same in every language, so its sentences are English; a page that shows one
 * asks `listMistake` for the same sentence as a key of the word tables. This module imports no
 * Blockly, so the pages that only show a run can use it.
 */
import type { WordKey, Words } from '../i18n/words';
import type { Said } from '../learn/said';

/** One of the sentences, as a key of the word tables with its slots. */
export interface ListMistake {
  readonly key: Extract<WordKey, `lists.${string}`>;
  readonly values?: Readonly<Record<string, string | number>>;
}

/**
 * The most things one list holds. The hub has 272 KB for its stored programs and everything the
 * running one keeps, together (FW lib/pbio/platform/prime_hub_f4/pbdrvconfig.h#L49, FW
 * lib/pbio/sys/storage.c#L357-L359 and FW bricks/_common/micropython.c#L364), and a full list makes
 * itself room for twice as many (MP py/objlist.c#L228-L236), so a loop that adds for ever would
 * end in Python's MemoryError. The places of a thousand things take 4 KB, one word each. FW and MP
 * are the commits ./pybricks.ts cites.
 */
export const LIST_MAX = 1000;

/** The sentences, as Python puts them together: ./lists.ts writes them, `listMistake` reads them. */
export const LIST_SENTENCES = {
  noItem: ['There is no item ', ': the list has ', '.'],
  noItemEmpty: ': the list is empty.',
  nothingToTake: 'There is nothing to take out: the list is empty.',
  full: ['The list is full: it holds ', ' at most.'],
} as const;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const { noItem, noItemEmpty, nothingToTake, full } = LIST_SENTENCES;
const NO_ITEM = new RegExp(
  `^${escape(noItem[0])}(.*)${escape(noItem[1])}(\\d+)${escape(noItem[2])}$`,
);
const NO_ITEM_EMPTY = new RegExp(`^${escape(noItem[0])}(.*)${escape(noItemEmpty)}$`);
const FULL = new RegExp(`^${escape(full[0])}(\\d+)${escape(full[1])}$`);

/** The sentence a list block stopped the program with, to say in any language; else null. */
export function listMistake(line: string): ListMistake | null {
  const text = line.trim();
  const missing = NO_ITEM.exec(text);
  if (missing) {
    return { key: 'lists.noItem', values: { place: missing[1]!, n: Number(missing[2]) } };
  }
  const empty = NO_ITEM_EMPTY.exec(text);
  if (empty) return { key: 'lists.noItemEmpty', values: { place: empty[1]! } };
  if (text === nothingToTake) return { key: 'lists.nothingToTake' };
  const most = FULL.exec(text);
  if (most) return { key: 'lists.full', values: { n: Number(most[1]) } };
  return null;
}

/** The last such sentence among the lines a program printed, if a list block stopped it. */
export function listMistakeIn(output: readonly string[]): string | null {
  return output.findLast((line) => listMistake(line) !== null)?.trim() ?? null;
}

/** "The program stopped." and why, from a run's error message; `null` for any other error. */
export function listStopped(message: string): Said | null {
  const why = listMistake(message);
  return why && { key: 'lists.stopped', values: { why: { said: why } } };
}

/** Such a sentence in a page's words. */
export function listMistakeWords(line: string, words: Words): string | null {
  const why = listMistake(line);
  return why && words(why.key, why.values);
}

/** "The program stopped." and why, in a page's words. */
export function listStoppedWords(message: string, words: Words): string | null {
  const why = listMistakeWords(message, words);
  return why && words('lists.stopped', { why });
}
