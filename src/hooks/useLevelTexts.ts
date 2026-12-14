'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale } from './useLocale';
import {
  loadLabelTexts,
  levelTextsAsBlocksShown,
  loadLevelTexts,
  type LabelTexts,
  type LevelTexts,
} from '@/lib/learn/texts';
import type { Locale } from '@/lib/i18n/locales';

/**
 * The Learn levels' own words in the language shown (ADR 0029, D5 step 2): `null` in English, and
 * while another language's table loads (the levels then show their English words). The blocks
 * they quote read as the blocks are shown: in English until they are translated
 * (src/lib/i18n/block-words.ts).
 */
export function useLevelTexts(): LevelTexts | null {
  const { locale, translated } = useLocale();
  const [loaded, setLoaded] = useState<{ locale: Locale; table: LevelTexts | null } | null>(null);
  useEffect(() => {
    let live = true;
    void loadLevelTexts(locale).then((table) => {
      if (live) setLoaded({ locale, table });
    });
    return () => {
      live = false;
    };
  }, [locale]);
  const table = loaded && loaded.locale === locale ? loaded.table : null;
  return useMemo(
    () => table && levelTextsAsBlocksShown(table, locale, translated),
    [table, locale, translated],
  );
}

/**
 * The names of the things on the mats in the language shown (ADR 0029 step 2b): `null` in
 * English, and while the table loads (the check's sentences then name them in English).
 */
export function useLabelTexts(): LabelTexts | null {
  const { locale } = useLocale();
  const [loaded, setLoaded] = useState<{ locale: Locale; table: LabelTexts | null } | null>(null);
  useEffect(() => {
    let live = true;
    void loadLabelTexts(locale).then((table) => {
      if (live) setLoaded({ locale, table });
    });
    return () => {
      live = false;
    };
  }, [locale]);
  return loaded && loaded.locale === locale ? loaded.table : null;
}
