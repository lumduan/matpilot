'use client';

import { useEffect, useState } from 'react';
import { useLocale } from './useLocale';
import {
  loadLabelTexts,
  loadLevelTexts,
  type LabelTexts,
  type LevelTexts,
} from '@/lib/learn/texts';
import type { Locale } from '@/lib/i18n/locales';

/**
 * The Learn levels' own words in the language shown (ADR 0029, D5 step 2): `null` in English, and
 * while another language's table loads (the levels then show their English words).
 */
export function useLevelTexts(): LevelTexts | null {
  const { locale } = useLocale();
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
  return loaded && loaded.locale === locale ? loaded.table : null;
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
