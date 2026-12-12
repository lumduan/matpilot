'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { chooseLocaleHere, currentLocale, subscribeLocale } from '@/lib/i18n/store';
import { wordsFor, type Words } from '@/lib/i18n/words';

/**
 * The language the site shows (ADR 0029), the same in every tab: English in the built page and
 * while it starts, then the chosen one. Sets `<html lang>` to it.
 */
export function useLocale(): {
  readonly locale: Locale;
  readonly choose: (locale: Locale) => void;
  readonly words: Words;
} {
  const locale = useSyncExternalStore(subscribeLocale, currentLocale, () => DEFAULT_LOCALE);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const words = useMemo(() => wordsFor(locale), [locale]);
  return { locale, choose: chooseLocaleHere, words };
}

/** The words of the language shown: `words('nav.learn')`. */
export const useWords = (): Words => useLocale().words;
