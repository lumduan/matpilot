'use client';

import { useCallback, useEffect, useState } from 'react';
import { loadBlockTexts, translateWith, type BlockTexts } from '@/lib/blocks/language';
import { useLocale } from './useLocale';

/**
 * The blocks' own words (ADR 0029, step 3) in the language shown, for a page that names blocks
 * without making them (the Learn maker's list of blocks). The language's table is loaded only
 * when that language is shown; until then, and in English, a text is its English.
 */
export function useBlockWords(): (english: string) => string {
  const { locale } = useLocale();
  const [texts, setTexts] = useState<BlockTexts | null>(null);
  useEffect(() => {
    let current = true;
    loadBlockTexts(locale).then(
      (loaded) => {
        if (current) setTexts(loaded);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [locale]);
  return useCallback(
    (english: string) => translateWith(locale === 'en' ? null : texts, english),
    [locale, texts],
  );
}
