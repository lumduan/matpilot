/**
 * The words of the site in a language (ADR 0029): `wordsFor(locale)` gives a function from a key
 * to its words, with its `{slots}` filled in. Framework-agnostic; the page gets it from
 * `useWords()` (src/hooks/useLocale.ts).
 *
 * The blocks a text names read as the blocks are shown (./block-words.ts): until the blocks are
 * translated, a Thai text quotes them in English (./block-quotes.ts, ./th-english-blocks.ts).
 */
import { asBlocksShown } from './block-quotes';
import { blocksTranslated } from './block-words';
import { EN, type WordKey } from './en';
import type { Locale } from './locales';
import { TH } from './th';
import { TH_WITH_ENGLISH_BLOCKS } from './th-english-blocks';

export type { WordKey } from './en';

const TABLES: Readonly<Record<Locale, Readonly<Record<WordKey, string>>>> = { en: EN, th: TH };

/** Each language's words that name the blocks outside a quote, as they read with English blocks. */
const WITH_ENGLISH_BLOCKS: Readonly<Partial<Record<Locale, Partial<Record<WordKey, string>>>>> = {
  th: TH_WITH_ENGLISH_BLOCKS,
};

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
  const own = TABLES[locale][key] ?? EN[key];
  const text = translated
    ? own
    : (WITH_ENGLISH_BLOCKS[locale]?.[key] ?? asBlocksShown(locale, false, own));
  return text.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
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

/** Every language's table, for the tests. */
export const TABLES_FOR_TESTS = TABLES;
