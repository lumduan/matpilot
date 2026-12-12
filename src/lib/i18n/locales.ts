/**
 * The site's languages (ADR 0029): English, the default and the code's own, and Thai. A language
 * is added by adding it here and giving it a table of words (./words.ts).
 *
 * Framework-agnostic: the browser's settings are passed in, so the rule is tested without one.
 */

export const LOCALES = ['en', 'th'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Each language in its own words, for the language list. */
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = { en: 'English', th: 'ไทย' };

/** Each language on the button, short. */
export const LOCALE_SHORT: Readonly<Record<Locale, string>> = { en: 'EN', th: 'ไทย' };

/** Where a choice made with the language button is kept in this browser. */
export const LOCALE_STORAGE_KEY = 'matpilot.locale.v1';

/** Thailand's time zone (IANA), the browser's stand-in for "in Thailand" (ADR 0029, D3). */
export const THAILAND_TIME_ZONE = 'Asia/Bangkok';

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

/**
 * The language to show (ADR 0029, D3): a choice made with the button wins; else Thai when the
 * device keeps Thailand's time or puts Thai first among its languages; else English.
 */
export function chooseLocale({
  saved,
  timeZone,
  languages,
}: {
  /** What the language button kept in this browser, if anything. */
  readonly saved?: string | null;
  /** `Intl.DateTimeFormat().resolvedOptions().timeZone`. */
  readonly timeZone?: string | null;
  /** `navigator.languages`, the person's languages in order. */
  readonly languages?: readonly string[] | null;
}): Locale {
  if (isLocale(saved)) return saved;
  if (timeZone === THAILAND_TIME_ZONE) return 'th';
  const first = languages?.[0]?.toLowerCase() ?? '';
  if (first === 'th' || first.startsWith('th-')) return 'th';
  return DEFAULT_LOCALE;
}
