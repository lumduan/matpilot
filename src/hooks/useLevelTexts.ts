'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useHoldWords, useLocale } from './useLocale';
import {
  loadLabelTexts,
  levelTextsAsBlocksShown,
  loadLevelTexts,
  loadProjectTexts,
  projectTextsAsBlocksShown,
  type LabelTexts,
  type LevelTexts,
  type ProjectTexts,
} from '@/lib/learn/texts';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { currentLocale } from '@/lib/i18n/store';

/** The levels' words of each language loaded so far; English needs none. */
const tables = new Map<Locale, LevelTexts | null>([[DEFAULT_LOCALE, null]]);

const loadTable = (locale: Locale): Promise<unknown> =>
  loadLevelTexts(locale).then((table) => tables.set(locale, table));

/** The projects' words of each language loaded so far (ADR 0033 D8); English needs none. */
const projectTables = new Map<Locale, ProjectTexts | null>([[DEFAULT_LOCALE, null]]);

const loadProjects = (locale: Locale): Promise<unknown> =>
  loadProjectTexts(locale).then((table) => projectTables.set(locale, table));

/** The names of the things on the mats in each language loaded so far; English needs none. */
const labelTables = new Map<Locale, LabelTexts | null>([[DEFAULT_LOCALE, null]]);

const loadLabels = (locale: Locale): Promise<unknown> =>
  loadLabelTexts(locale)
    .catch(() => null)
    .then((table) => labelTables.set(locale, table));

/**
 * Every level's and project's words in a language, for a page built in it (ADR 0048): it is drawn
 * with them from the start, when it is built and when the browser starts it.
 */
export const levelWords = (locale: Locale): Promise<unknown> =>
  Promise.all([loadTable(locale), loadProjects(locale), loadLabels(locale)]);

// A Thai visitor's first view waits for these words (src/lib/i18n/first-paint.ts), so they start
// loading as soon as the page's scripts run, beside the page starting, and the page draws them in
// the same pass as its other Thai words when they are in by then. Before, they loaded after the
// page had started, and drew the whole Learn map once more: 0.7 to 1 s more, with the CPU slowed
// 4x.
if (typeof window !== 'undefined' && currentLocale() !== DEFAULT_LOCALE) {
  // The names on the mats too: they come with the words, and the mat is drawn with them the first
  // time.
  void levelWords(currentLocale());
}

/**
 * The words of a level that is in no table, for the part of a page inside it: a day's level
 * (ADR 0055), made in the browser with its words in the language shown.
 */
const MoreTexts = createContext<LevelTexts | null>(null);
export const MoreLevelTexts = MoreTexts.Provider;

/**
 * The Learn levels' own words in the language shown (ADR 0029, D5 step 2): `null` in English, and
 * while another language's table loads (the levels then show their English words). The blocks
 * they quote read as the blocks are shown: in English until they are translated
 * (src/lib/i18n/block-words.ts). A Thai visitor's first view waits for them.
 */
export function useLevelTexts(): LevelTexts | null {
  const { locale, translated } = useLocale();
  // Draws again when a table comes in.
  const [, setArrived] = useState<Locale | null>(null);
  const ready = tables.has(locale);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadTable(locale).then(() => {
      if (live) setArrived(locale);
    });
    return () => {
      live = false;
    };
  }, [locale, ready]);
  useHoldWords(!ready);
  const table = tables.get(locale) ?? null;
  const shown = useMemo(
    () => table && levelTextsAsBlocksShown(table, locale, translated),
    [table, locale, translated],
  );
  const more = useContext(MoreTexts);
  return useMemo(() => (more ? { ...shown, ...more } : shown), [more, shown]);
}

/**
 * The projects' own words in the language shown (ADR 0033 D8), as `useLevelTexts` gives the
 * levels': `null` in English and while the table loads. A Thai visitor's first view waits for
 * them too. They come from the same module as the levels' words, so they load with them.
 */
export function useProjectTexts(): ProjectTexts | null {
  const { locale, translated } = useLocale();
  const [, setArrived] = useState<Locale | null>(null);
  const ready = projectTables.has(locale);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadProjects(locale).then(() => {
      if (live) setArrived(locale);
    });
    return () => {
      live = false;
    };
  }, [locale, ready]);
  useHoldWords(!ready);
  const table = projectTables.get(locale) ?? null;
  return useMemo(
    () => table && projectTextsAsBlocksShown(table, locale, translated),
    [table, locale, translated],
  );
}

/**
 * The names of the things on the mats in the language shown (ADR 0029 step 2b): `null` in
 * English, and while the table loads (the check's sentences then name them in English).
 */
export function useLabelTexts(): LabelTexts | null {
  const { locale } = useLocale();
  const [, setArrived] = useState<Locale | null>(null);
  const ready = labelTables.has(locale);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadLabels(locale).then(() => {
      if (live) setArrived(locale);
    });
    return () => {
      live = false;
    };
  }, [locale, ready]);
  return labelTables.get(locale) ?? null;
}

/**
 * The names to write on a mat's picture: `useLabelTexts`, but `undefined` while they are not known,
 * so that the picture, some 17 MB of pixels, is made once and never with the English names first.
 * That is so while the page starts, when it draws the built page's English (`useLocale`), and while
 * the table loads. A table that cannot be loaded gives `null`: the English names.
 */
export function useMatNames(): LabelTexts | null | undefined {
  const { locale } = useLocale();
  const table = useLabelTexts();
  return locale === currentLocale() && labelTables.has(locale) ? table : undefined;
}
