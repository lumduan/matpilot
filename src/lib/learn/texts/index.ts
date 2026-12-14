/**
 * A Learn level's own words in another language (ADR 0029, D5 step 2): its title, story, goal,
 * hints, its mat's versions' names, a predict level's question and a guide's steps. English is
 * the level itself (../units/); each other language has a table by level id (./th.ts), loaded
 * only when that language is shown. A level a table lacks (a made level, ADR 0023) keeps its
 * English.
 */
import type { Level } from '../level';
import { withEnglishBlocks } from '../../i18n/block-quotes';
import type { Locale } from '../../i18n/locales';

/** A level's words in a language: as many hints, versions and steps as the level has. */
export interface LevelText {
  /**
   * The fingerprint of the English these words were translated from (`englishFingerprint`): when
   * a level's English words change, ./texts.test.ts fails until its translation is brought up to
   * date and this is set to the new fingerprint.
   */
  readonly from: string;
  readonly title: string;
  readonly story?: string;
  readonly goal: string;
  readonly hints: readonly string[];
  /** The mat's first version's name (`Level.label`). */
  readonly label?: string;
  /** The other versions' names, in the order of `Level.trials`. */
  readonly trials?: readonly string[];
  /** A predict level's question. */
  readonly question?: string;
  /** A guide's steps, in order. */
  readonly steps?: readonly string[];
}

export type LevelTexts = Readonly<Record<string, LevelText>>;

/** What the page shows of a level, in the language of `table` where it has the words. */
export interface ShownLevel {
  readonly title: string;
  readonly story: string;
  readonly goal: string;
  readonly hints: readonly string[];
  readonly question: string | null;
  /** The name of the mat's version `index` (0 the first), or its English name. */
  readonly version: (index: number, english: string) => string;
  /** A guide's step `index`, or its English words. */
  readonly step: (index: number, english: string) => string;
}

export function shownLevel(level: Level, table: LevelTexts | null): ShownLevel {
  const text = table?.[level.id];
  return {
    title: text?.title ?? level.title,
    story: text ? (text.story ?? '') : level.story,
    goal: text?.goal ?? level.goal,
    hints: text && text.hints.length === level.hints.length ? text.hints : level.hints,
    question: level.prediction ? (text?.question ?? level.prediction.question) : null,
    version: (index, english) => (index === 0 ? text?.label : text?.trials?.[index - 1]) ?? english,
    step: (index, english) => text?.steps?.[index] ?? english,
  };
}

/**
 * A short fingerprint of a level's English words (FNV-1a, 32 bits, over the UTF-8 of their JSON):
 * a translation records the one it was made from, so a change to the English is noticed.
 */
export function englishFingerprint(level: Level): string {
  const words = [
    level.title,
    level.story,
    level.goal,
    level.hints,
    level.label ?? null,
    (level.trials ?? []).map((trial) => trial.label),
    level.prediction?.question ?? null,
    (level.steps ?? []).map((step) => step.text),
  ];
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(JSON.stringify(words))) {
    hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * The names of the things on the levels' mats in a language (ADR 0029 step 2b), by English name,
 * for what a run's check says ("หุ่นหยุดในบ้านสีเหลือง"). The mats themselves stay as drawn.
 */
export type LabelTexts = Readonly<Record<string, string>>;

/** A language's names of the mats' things, loaded when it is first shown; English needs none. */
export async function loadLabelTexts(locale: Locale): Promise<LabelTexts | null> {
  if (locale === 'th') return (await import('./th')).TH_LABELS;
  return null;
}

/** Each table with its quoted blocks in English, made once. */
const withEnglish = new WeakMap<LevelTexts, LevelTexts>();

/**
 * A language's table as the blocks are shown (ADR 0029, D5 step 3 as amended on 2026-12-14,
 * src/lib/i18n/block-words.ts): as it is when the blocks speak the language, else with every
 * block a level's words quote (“…”) as the English block reads (src/lib/i18n/block-quotes.ts).
 */
export function levelTextsAsBlocksShown(
  table: LevelTexts,
  locale: Locale,
  translated: boolean,
): LevelTexts {
  if (translated || locale === 'en') return table;
  const known = withEnglish.get(table);
  if (known) return known;
  const say = (text: string) => withEnglishBlocks(locale, text);
  const sayAll = (texts: readonly string[] | undefined) => texts?.map(say);
  const made: LevelTexts = Object.fromEntries(
    Object.entries(table).map(([id, text]) => [
      id,
      {
        ...text,
        title: say(text.title),
        ...(text.story === undefined ? {} : { story: say(text.story) }),
        goal: say(text.goal),
        hints: text.hints.map(say),
        ...(text.label === undefined ? {} : { label: say(text.label) }),
        ...(text.trials === undefined ? {} : { trials: sayAll(text.trials) }),
        ...(text.question === undefined ? {} : { question: say(text.question) }),
        ...(text.steps === undefined ? {} : { steps: sayAll(text.steps) }),
      },
    ]),
  );
  withEnglish.set(table, made);
  return made;
}

/** The table of a language, loaded when it is first shown; English needs none. */
export async function loadLevelTexts(locale: Locale): Promise<LevelTexts | null> {
  if (locale === 'th') return (await import('./th')).TH_LEVELS;
  return null;
}
