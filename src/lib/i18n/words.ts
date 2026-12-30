/**
 * The words of the site in a language (ADR 0029): `wordsFor(locale)` gives a function from a key
 * to its words, with its `{slots}` filled in. Framework-agnostic; the page gets it from
 * `useWords()` (src/hooks/useLocale.ts).
 *
 * The blocks a text names read as the blocks are shown (./block-words.ts): until the blocks are
 * translated, a Thai text quotes them in English (./block-quotes.ts, ./th-english-blocks.ts).
 *
 * Only English is in here. Another language's words are loaded when it is first shown
 * (./tables.ts); until they are in, its words are the English ones. So say a word when it is
 * needed, never while a module loads (a table made then would keep the English).
 */
import { asBlocksShown } from './block-quotes';
import { blocksTranslated } from './block-words';
import { EN, type WordKey } from './en';
import type { Locale } from './locales';
import { languageWords } from './tables';

export type { WordKey } from './en';

/** The `{name}` slots of a text, in order. */
export const slotsOf = (text: string): string[] =>
  [...text.matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1]!);

/**
 * A key's words in a language, with `values` put in their slots. `translated` says whether the
 * blocks speak the language (./block-words.ts; this browser's choice when not given): when not,
 * the blocks the words name read as the English blocks do.
 */
export function translate(
  locale: Locale,
  key: WordKey,
  values: Readonly<Record<string, string | number>> = {},
  translated: boolean = blocksTranslated(),
): string {
  const language = languageWords(locale);
  const own = language?.words[key] ?? EN[key];
  const text = translated
    ? own
    : (language?.withEnglishBlocks[key] ?? asBlocksShown(locale, false, own));
  return text.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string, at: number) =>
    name in values ? apart(text[at - 1], String(values[name]), text[at + whole.length]) : whole,
  );
}

const THAI = /[\u0e01-\u0e4e]/;
const LATIN = /[a-z]/i;

/**
 * Thai puts no space between words, but one around a word in English letters: a name a child gave
 * in English ("หยุดใน Green area") does not run into the Thai beside it.
 */
function apart(before: string | undefined, value: string, after: string | undefined): string {
  const start = before && THAI.test(before) && LATIN.test(value.charAt(0)) ? ' ' : '';
  const end = after && THAI.test(after) && LATIN.test(value.charAt(value.length - 1)) ? ' ' : '';
  return `${start}${value}${end}`;
}

export type Words = (key: WordKey, values?: Readonly<Record<string, string | number>>) => string;

/**
 * A language's words. `translated` fixes whether the blocks they name are in the language (a
 * page passes the choice it shows, so its words change with it); when not given, this browser's
 * choice when each is said.
 */
export const wordsFor =
  (locale: Locale, translated?: boolean): Words =>
  (key, values) =>
    translate(locale, key, values, translated);
