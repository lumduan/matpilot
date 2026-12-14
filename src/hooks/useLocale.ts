'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { blocksTranslated, subscribeBlockWords } from '@/lib/i18n/block-words';
import { holdWords, showWords } from '@/lib/i18n/first-paint';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { chooseLocaleHere, currentLocale, subscribeLocale } from '@/lib/i18n/store';
import { wordsFor, type Words } from '@/lib/i18n/words';

/**
 * The language the site shows (ADR 0029), the same in every tab: English in the built page and
 * while it starts, then the chosen one. `<html lang>` follows it (`usePageLanguage`).
 *
 * `translated` is whether the blocks speak it too (src/lib/i18n/block-words.ts): the words name
 * the blocks as they are shown, so they change when it does.
 */
export function useLocale(): {
  readonly locale: Locale;
  readonly choose: (locale: Locale) => void;
  readonly words: Words;
  readonly translated: boolean;
} {
  const locale = useSyncExternalStore(subscribeLocale, currentLocale, () => DEFAULT_LOCALE);
  const translated = useSyncExternalStore(subscribeBlockWords, blocksTranslated, () => false);
  const words = useMemo(() => wordsFor(locale, translated), [locale, translated]);
  return { locale, choose: chooseLocaleHere, words, translated };
}

/** The words of the language shown: `words('nav.learn')`. */
export const useWords = (): Words => useLocale().words;

/**
 * The page's language, once for the whole page (the root layout's `PageLanguage`): sets
 * `<html lang>` to the language shown and, when that is the language the head script chose
 * (src/lib/i18n/first-paint.ts), shows the words it hid. While the page starts it draws the built
 * page's English, and `<html lang>` keeps the head script's language.
 */
export function usePageLanguage(): void {
  const { locale } = useLocale();
  useEffect(() => {
    const target = currentLocale();
    if (locale === target) document.documentElement.lang = locale;
    showWords(locale, target);
  }, [locale]);
}

/**
 * Holds a Thai visitor's first view back while `loading` is true: a part of the page still
 * loading its words in the language shown (src/lib/i18n/first-paint.ts `holdWords`).
 */
export function useHoldWords(loading: boolean): void {
  useEffect(() => (loading ? holdWords() : undefined), [loading]);
}
