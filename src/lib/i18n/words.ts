/**
 * The words of the site in a language (ADR 0029): `wordsFor(locale)` gives a function from a key
 * to its words, with its `{slots}` filled in. Framework-agnostic; the page gets it from
 * `useWords()` (src/hooks/useLocale.ts).
 */
import { EN, type WordKey } from './en';
import type { Locale } from './locales';
import { TH } from './th';

export type { WordKey } from './en';

const TABLES: Readonly<Record<Locale, Readonly<Record<WordKey, string>>>> = { en: EN, th: TH };

/** The `{name}` slots of a text, in order. */
export const slotsOf = (text: string): string[] =>
  [...text.matchAll(/\{([a-zA-Z]+)\}/g)].map((match) => match[1]!);

/** A key's words in a language, with `values` put in their slots. */
export function translate(
  locale: Locale,
  key: WordKey,
  values: Readonly<Record<string, string | number>> = {},
): string {
  const text = TABLES[locale][key] ?? EN[key];
  return text.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

export type Words = (key: WordKey, values?: Readonly<Record<string, string | number>>) => string;

export const wordsFor =
  (locale: Locale): Words =>
  (key, values) =>
    translate(locale, key, values);

/** Every language's table, for the tests. */
export const TABLES_FOR_TESTS = TABLES;
