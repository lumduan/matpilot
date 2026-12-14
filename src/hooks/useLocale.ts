'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { blocksTranslated, subscribeBlockWords } from '@/lib/i18n/block-words';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { chooseLocaleHere, currentLocale, subscribeLocale } from '@/lib/i18n/store';
import { wordsFor, type Words } from '@/lib/i18n/words';

/**
 * The language the site shows (ADR 0029), the same in every tab: English in the built page and
 * while it starts, then the chosen one. Sets `<html lang>` to it.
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
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const words = useMemo(() => wordsFor(locale, translated), [locale, translated]);
  return { locale, choose: chooseLocaleHere, words, translated };
}

/** The words of the language shown: `words('nav.learn')`. */
export const useWords = (): Words => useLocale().words;
