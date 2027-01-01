/**
 * The words of the languages other than English, each loaded when it is first shown (ADR 0029,
 * amended 2026-12-28). English is in the page's own scripts (./en.ts): the site is built in it, and
 * a word another language lacks is said in it. The others are files of their own, so a reader of
 * English does not download the Thai words (72 KB of every page's first visit, before this).
 *
 * `./words.ts` and `./block-quotes.ts` read them here; `./store.ts` asks for them, and shows the
 * language once they are in (`shownLocale`).
 */
import type { WordKey } from './en';
import type { Locale } from './locales';

export interface LanguageWords {
  /** How scripts/words-preload.mjs finds the built file these are in. */
  readonly file: `matpilot-words-file:${string}`;
  /** Every word of the site (./th.ts). */
  readonly words: Readonly<Record<WordKey, string>>;
  /** Those that name the blocks outside a quote, as they read with English blocks. */
  readonly withEnglishBlocks: Readonly<Partial<Record<WordKey, string>>>;
  /** The blocks its texts quote, by their words in it, to the English blocks' words. */
  readonly quotes: Readonly<Record<string, string>>;
}

/** What loads a language's words. */
const LOAD: Readonly<Partial<Record<Locale, () => Promise<LanguageWords>>>> = {
  th: () => import('./thai').then((module) => module.THAI),
  es: () => import('./spanish').then((module) => module.SPANISH),
};

const here = new Map<Locale, LanguageWords>();
const coming = new Map<Locale, Promise<boolean>>();
/** Those whose last load failed. */
const failed = new Set<Locale>();

/** A language's words, or undefined while they are not in (and for English). */
export const languageWords = (locale: Locale): LanguageWords | undefined => here.get(locale);

/** True when a language can be shown now: English always. */
export const wordsHere = (locale: Locale): boolean =>
  LOAD[locale] === undefined || here.has(locale);

export function addWords(locale: Locale, words: LanguageWords): void {
  here.set(locale, words);
}

/**
 * Loads a language's words, once: true when they are in, false when they could not be loaded
 * (no internet, and no copy on this device). A load that failed is not tried again by itself:
 * the page asks at every draw. `again` is for the language button, which is pressed to try again.
 */
export function fetchWords(
  locale: Locale,
  again = false,
  load: (() => Promise<LanguageWords>) | undefined = LOAD[locale],
): Promise<boolean> {
  if (!load || here.has(locale)) return Promise.resolve(true);
  const known = coming.get(locale);
  if (known && !(again && failed.has(locale))) return known;
  failed.delete(locale);
  const loading = load().then(
    (words) => {
      addWords(locale, words);
      return true;
    },
    () => {
      failed.add(locale);
      return false;
    },
  );
  coming.set(locale, loading);
  return loading;
}

/** For tests: a page with only its English. */
export function forgetWords(): void {
  here.clear();
  coming.clear();
  failed.clear();
}
