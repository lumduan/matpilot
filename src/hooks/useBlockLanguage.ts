'use client';

import { blockLocaleFor, chooseBlocksTranslated } from '@/lib/i18n/block-words';
import type { Locale } from '@/lib/i18n/locales';
import { useLocale } from './useLocale';

/**
 * The language the blocks speak (src/lib/i18n/block-words.ts): English, until the "Translate
 * into Thai" button (src/components/BlockWordsButton.tsx) shows them in the language shown. The
 * block editors (`useBlocksEditor`, `useLevelEditor`) and the pages that name blocks read it.
 */
export function useBlockLanguage(): {
  /** The language the site shows. */
  readonly locale: Locale;
  /** The language the blocks speak. */
  readonly blockLocale: Locale;
  /** The button's choice: the blocks speak the language shown (when it is not English). */
  readonly translated: boolean;
  /** True when the button is shown: the site is in a language other than English. */
  readonly canTranslate: boolean;
  readonly setTranslated: (translated: boolean) => void;
} {
  const { locale, translated } = useLocale();
  return {
    locale,
    blockLocale: blockLocaleFor(locale, translated),
    translated,
    canTranslate: locale !== 'en',
    setTranslated: chooseBlocksTranslated,
  };
}
