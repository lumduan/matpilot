'use client';

import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { blocksTranslated, subscribeBlockWords } from '@/lib/i18n/block-words';
import { holdWords, pageStarted, showWords } from '@/lib/i18n/first-paint';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { chooseLocaleHere, currentLocale, shownLocale, subscribeLocale } from '@/lib/i18n/store';
import { wordsFor, type Words } from '@/lib/i18n/words';
import { BuiltLocale } from './builtLocale';

// A Thai visitor's words start loading as soon as the page's scripts run, beside the page starting
// (src/lib/i18n/tables.ts), and the page's first view waits for them (src/lib/i18n/first-paint.ts).
if (typeof window !== 'undefined') {
  pageStarted();
  shownLocale();
}

/**
 * The language the site shows (ADR 0029), the same in every tab: the built page's own
 * (`BuiltLocale`) while it starts, then the chosen one, once its words are in. `<html lang>`
 * follows it (`usePageLanguage`).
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
  const built = useContext(BuiltLocale);
  const locale = useSyncExternalStore(subscribeLocale, shownLocale, () => built);
  const translated = useSyncExternalStore(subscribeBlockWords, blocksTranslated, () => false);
  const words = useMemo(() => wordsFor(locale, translated), [locale, translated]);
  return { locale, choose: chooseLocaleHere, words, translated };
}

/** The words of the language shown: `words('nav.learn')`. */
export const useWords = (): Words => useLocale().words;

/**
 * The words of the language the blocks are shown in: English until the "Translate into Thai"
 * button is pressed (src/lib/i18n/block-words.ts). For what is made of a block's own words outside
 * the editor, as the Mats page's list of moves. (`useBlockWords` gives a block's word for its English.)
 */
export function useWordsAsBlocks(): Words {
  const { locale, translated } = useLocale();
  return useMemo(
    () => wordsFor(translated ? locale : DEFAULT_LOCALE, translated),
    [locale, translated],
  );
}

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

/**
 * Holds a Thai visitor's first view back, while `waiting`, until the function it returns is called:
 * for a part that a child loads later, inside `<Suspense>`, and says so from its effect when it is
 * on screen (a Docs page's Thai twin, `DocsMain`). No state, so the page is not drawn again to
 * show the words. The hold is taken in a layout effect, which runs before any effect of the same
 * commit, so a child already loaded cannot let go before it is held. `key` names what is waited
 * for: a new one is held afresh.
 */
export function useHoldWordsUntil(waiting: boolean, key: string): () => void {
  const release = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (!waiting) return;
    const done = holdWords();
    release.current = done;
    return () => {
      done();
      release.current = null;
    };
  }, [waiting, key]);
  return useCallback(() => release.current?.(), []);
}
