'use client';

import { useCallback, useEffect, useState } from 'react';
import { loadBlockTexts, translateWith, type BlockTexts } from '@/lib/blocks/language';
import { useBlockLanguage } from './useBlockLanguage';

/**
 * The blocks' own words (ADR 0029, step 3) in the language the blocks speak (English until they
 * are translated, src/lib/i18n/block-words.ts), for a page that names blocks without making them
 * (the Learn maker's list of blocks). The language's table is loaded only when the blocks speak
 * it; until then, and in English, a text is its English.
 */
export function useBlockWords(): (english: string) => string {
  const { blockLocale } = useBlockLanguage();
  const [texts, setTexts] = useState<BlockTexts | null>(null);
  useEffect(() => {
    let current = true;
    loadBlockTexts(blockLocale).then(
      (loaded) => {
        if (current) setTexts(loaded);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [blockLocale]);
  return useCallback(
    (english: string) => translateWith(blockLocale === 'en' ? null : texts, english),
    [blockLocale, texts],
  );
}
