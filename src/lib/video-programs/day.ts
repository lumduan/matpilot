/**
 * An episode's day in words (ADR 0051 D4), in the visitor's own time zone, and the day the Videos
 * page can be looked at beforehand (D6).
 */
import type { Locale } from '../i18n/locales';

/** As the site writes its other dates (src/components/blocks/describe.ts). */
const LANGUAGE: Readonly<Record<Locale, string>> = { en: 'en-GB', th: 'th-TH' };

/**
 * A time in the visitor's language and time zone. There is no year in it: the next episode is some
 * weeks away at most, and in Thai the year would be another one (2570 for 2027).
 */
export interface DayWords {
  /** “Sunday 17 January”. */
  readonly day: string;
  readonly weekday: string;
  /** “17”. */
  readonly date: string;
  readonly month: string;
  /** “21:00”. */
  readonly time: string;
}

export function dayWords(moment: number, locale: Locale, timeZone?: string): DayWords {
  const words = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(LANGUAGE[locale], { timeZone, ...options }).format(moment);
  return {
    // Some browsers put a comma after the English weekday, some do not.
    day: words({ weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''),
    weekday: words({ weekday: 'long' }),
    date: words({ day: 'numeric' }),
    month: words({ month: 'long' }),
    time: words({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  };
}

/**
 * The time asked for in the address, `/videos?day=2027-01-17`, or `null`. A day alone is its last
 * minute in the visitor's time zone, so with that evening's episode; `?day=2027-01-17T20:00` is that
 * minute.
 */
export function dayAsked(query: string): number | null {
  const day = new URLSearchParams(query).get('day');
  if (!day) return null;
  const at = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T23:59:00` : day);
  return Number.isNaN(at) ? null : at;
}
