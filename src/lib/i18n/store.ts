/**
 * The language the site shows here (ADR 0029): the choice made with the language button, kept in
 * this browser, or else the automatic choice from the browser's settings (./locales.ts). Read
 * as the sound switches are (../sound/settings.ts): the same in every tab, and still working where
 * storage is blocked (the choice then lasts for this page).
 */
import { chooseLocale, DEFAULT_LOCALE, LOCALE_STORAGE_KEY, type Locale } from './locales';

const listeners = new Set<() => void>();
/** This page's own choice, so the button still works where storage is blocked. */
let chosen: Locale | null = null;

/** The language to show now. */
export function currentLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  if (chosen) return chosen;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    // Blocked storage: the automatic choice.
  }
  let timeZone: string | null = null;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    // No time zone: the languages decide.
  }
  return chooseLocale({ saved, timeZone, languages: window.navigator.languages });
}

/** The language button's choice, kept in this browser. */
export function chooseLocaleHere(locale: Locale): void {
  chosen = locale;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Not remembered; it still holds on this page.
  }
  for (const listener of [...listeners]) listener();
}

/** Hears every change of language, this page's or another tab's. */
export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
      chosen = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
