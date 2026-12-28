/**
 * The language the site shows here (ADR 0029): the choice made with the language button, kept in
 * this browser, or else the automatic choice from the browser's settings (./locales.ts). Read
 * as the sound switches are (../sound/settings.ts): the same in every tab, and still working where
 * storage is blocked (the choice then lasts for this page).
 *
 * The answer is worked out once and kept (the 2026-12-14 review, P3): `currentLocale` is what
 * every `useLocale` reads on every draw, 630 times as the Learn map first opens, and working it out
 * reads storage and the time zone (0.15 ms each time). The language button and a choice made in
 * another tab (a "storage" event) forget it.
 */
import { chooseLocale, DEFAULT_LOCALE, LOCALE_STORAGE_KEY, type Locale } from './locales';
import { fetchWords, wordsHere } from './tables';

const listeners = new Set<() => void>();
/** This page's own choice, so the button still works where storage is blocked. */
let chosen: Locale | null = null;
/** The answer worked out last, until something changes it. */
let known: Locale | null = null;
/** Whether this page hears other tabs' choices, to forget `known`. */
let hearing = false;

const forget = (event: StorageEvent) => {
  if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
    chosen = null;
    known = null;
  }
};

/**
 * The language the page speaks now: the one to show (`currentLocale`), or English while its words
 * are not in (./tables.ts). Asking for it loads them, and every listener hears when they are in.
 */
export function shownLocale(): Locale {
  const locale = currentLocale();
  if (wordsHere(locale)) return locale;
  bring(locale);
  return DEFAULT_LOCALE;
}

let bringing: Promise<boolean> | null = null;
/** What a page loads beside the words (`showWith`). */
const beside: Promise<unknown>[] = [];

/**
 * Words a page loads for itself, as the Learn levels' own: the language is shown once they are in
 * as well, so the page is drawn once for both. Drawn for each, the Learn map's Thai came 0.4 s
 * later on a slow phone. A part that cannot be loaded does not hold the language back.
 */
export function showWith(loading: Promise<unknown>): void {
  beside.push(loading);
}

/** Loads a language's words and tells the listeners, once for each load. */
function bring(locale: Locale, again = false): void {
  const loading = fetchWords(locale, again);
  if (loading === bringing) return;
  bringing = loading;
  void loading.then(async (came) => {
    if (!came) return;
    await Promise.allSettled(beside.splice(0));
    for (const listener of [...listeners]) listener();
  });
}

/** The language to show: the choice made here, or the automatic one. */
export function currentLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  if (chosen) return chosen;
  if (known) return known;
  if (!hearing) {
    // Before any subscriber's listener, so the answer is forgotten before they ask again.
    window.addEventListener('storage', forget);
    hearing = true;
  }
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
  known = chooseLocale({ saved, timeZone, languages: window.navigator.languages });
  return known;
}

/** The language button's choice, kept in this browser. */
export function chooseLocaleHere(locale: Locale): void {
  chosen = locale;
  known = null;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Not remembered; it still holds on this page.
  }
  // Pressed again after its words could not be loaded: tried again.
  if (!wordsHere(locale)) bring(locale, true);
  for (const listener of [...listeners]) listener();
}

/** Hears every change of language, this page's or another tab's. */
export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
      forget(event);
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** For tests: a new page, with nothing chosen or known. */
export function resetLocaleStore(): void {
  chosen = null;
  known = null;
  hearing = false;
  bringing = null;
  beside.length = 0;
  listeners.clear();
}
