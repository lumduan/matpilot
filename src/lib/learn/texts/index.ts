/**
 * A Learn level's own words in another language (ADR 0029, D5 step 2): its title, story, goal,
 * hints, its mat's versions' names, a predict level's question and a guide's steps. English is
 * the level itself (../units/); each other language has a table by level id (./th.ts), loaded
 * only when that language is shown. A level a table lacks (a made level, ADR 0023) keeps its
 * English.
 */
import type { AiAnswer, Level } from '../level';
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
  /** A judge level's request, the AI's answer, and why it is right or wrong. */
  readonly ai?: AiWords;
}

/** The words of a judge level's AI answer (`Level.aiAnswer`): whether it is right is no word. */
export type AiWords = Omit<AiAnswer, 'right'>;

export type LevelTexts = Readonly<Record<string, LevelText>>;

/** What the page shows of a level, in the language of `table` where it has the words. */
export interface ShownLevel {
  readonly title: string;
  readonly story: string;
  readonly goal: string;
  readonly hints: readonly string[];
  readonly question: string | null;
  readonly ai: AiWords | null;
  /** The name of the mat's version `index` (0 the first), or its English name. */
  readonly version: (index: number, english: string) => string;
  /** A guide's step `index`, or its English words. */
  readonly step: (index: number, english: string) => string;
}

/** A level's title, for a page that has only its card (../cards.ts). */
export const shownTitle = (level: Pick<Level, 'id' | 'title'>, table: LevelTexts | null): string =>
  table?.[level.id]?.title ?? level.title;

export function shownLevel(level: Level, table: LevelTexts | null): ShownLevel {
  const text = table?.[level.id];
  return {
    title: shownTitle(level, table),
    story: text ? (text.story ?? '') : level.story,
    goal: text?.goal ?? level.goal,
    hints: text && text.hints.length === level.hints.length ? text.hints : level.hints,
    question: level.prediction ? (text?.question ?? level.prediction.question) : null,
    ai: level.aiAnswer ? (text?.ai ?? level.aiAnswer) : null,
    version: (index, english) => (index === 0 ? text?.label : text?.trials?.[index - 1]) ?? english,
    step: (index, english) => text?.steps?.[index] ?? english,
  };
}

/**
 * A short fingerprint of a level's English words (FNV-1a, 32 bits, over the UTF-8 of their JSON):
 * a translation records the one it was made from, so a change to the English is noticed.
 */
export function englishFingerprint(level: Level): string {
  const { aiAnswer } = level;
  const words = [
    level.title,
    level.story,
    level.goal,
    level.hints,
    level.label ?? null,
    (level.trials ?? []).map((trial) => trial.label),
    level.prediction?.question ?? null,
    (level.steps ?? []).map((step) => step.text),
    // Only where there are some, so that every other level keeps its fingerprint.
    ...(aiAnswer ? [[aiAnswer.request, aiAnswer.answer, aiAnswer.why]] : []),
  ];
  return fingerprint(words);
}

/** FNV-1a, 32 bits, over the UTF-8 of a value's JSON. */
function fingerprint(value: unknown): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) {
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
  if (locale === 'es') return (await import('./es')).ES_LABELS;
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
        ...(text.ai === undefined
          ? {}
          : {
              ai: {
                request: say(text.ai.request),
                answer: say(text.ai.answer),
                why: say(text.ai.why),
              },
            }),
      },
    ]),
  );
  withEnglish.set(table, made);
  return made;
}

/** The table of a language, loaded when it is first shown; English needs none. */
export async function loadLevelTexts(locale: Locale): Promise<LevelTexts | null> {
  if (locale === 'th') return (await import('./th')).TH_LEVELS;
  if (locale === 'es') return (await import('./es')).ES_LEVELS;
  return null;
}

// --- Projects (ADR 0033 D8): a project's own words, as a level's ------------------------------

/** A project's words in a language, beside its levels' in the same file (./th/<project>.json). */
export interface ProjectText {
  /** The fingerprint of the English these words were translated from (`projectFingerprint`). */
  readonly from: string;
  readonly title: string;
  readonly about: string;
  /** Its video's name; a trial has none (`Project.trial`), and no key for it here. */
  readonly video?: string;
  readonly realThing: string;
  readonly program: string;
  readonly need: string;
  readonly grownUps: string;
}

export type ProjectTexts = Readonly<Record<string, ProjectText>>;

/** A project's words, as English has them (../projects.ts) or a language's table. */
export type ShownProject = Omit<ProjectText, 'from'>;

/** What a project's words are, for its fingerprint and its page. */
const projectWords = (project: ShownProject): ShownProject => ({
  title: project.title,
  about: project.about,
  ...(project.video === undefined ? {} : { video: project.video }),
  realThing: project.realThing,
  program: project.program,
  need: project.need,
  grownUps: project.grownUps,
});

/** What the page shows of a project, in the language of `table` where it has the words. */
export const shownProject = (
  project: ShownProject & { readonly id: string },
  table: ProjectTexts | null,
): ShownProject => projectWords(table?.[project.id] ?? project);

/** A fingerprint of a project's English words, as `englishFingerprint` is a level's. */
export const projectFingerprint = (project: ShownProject): string =>
  fingerprint(projectWords(project));

/** The projects' table of a language, loaded with its levels' table; English needs none. */
export async function loadProjectTexts(locale: Locale): Promise<ProjectTexts | null> {
  if (locale === 'th') return (await import('./th')).TH_PROJECTS;
  if (locale === 'es') return (await import('./es')).ES_PROJECTS;
  return null;
}

/** A projects' table with its quoted blocks as the blocks are shown (`levelTextsAsBlocksShown`). */
export function projectTextsAsBlocksShown(
  table: ProjectTexts,
  locale: Locale,
  translated: boolean,
): ProjectTexts {
  if (translated || locale === 'en') return table;
  const say = (text: string) => withEnglishBlocks(locale, text);
  return Object.fromEntries(
    Object.entries(table).map(([id, text]) => [
      id,
      {
        from: text.from,
        title: say(text.title),
        about: say(text.about),
        ...(text.video === undefined ? {} : { video: text.video }),
        realThing: say(text.realThing),
        program: say(text.program),
        need: say(text.need),
        grownUps: say(text.grownUps),
      },
    ]),
  );
}
