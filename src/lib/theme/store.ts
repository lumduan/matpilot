/**
 * The light or dark choice kept in this browser (./theme.ts), read as the sound switches and the
 * language are (../sound/settings.ts, ../i18n/store.ts): the same in every tab, and still working
 * where storage is blocked (the choice then lasts for this page). A change is written on the page
 * at once (`<html data-theme>`, and the theme-color meta tags), so the CSS follows it before
 * anyone listening hears of it.
 */
import {
  parseThemeChoice,
  resolveTheme,
  SYSTEM_DARK_QUERY,
  THEME_ATTRIBUTE,
  THEME_STORAGE_KEY,
  themeAttribute,
  themeColorFor,
  type Theme,
  type ThemeChoice,
} from './theme';

const listeners = new Set<() => void>();
/** This page's own choice, so the menu still works where storage is blocked. */
let chosen: ThemeChoice | null = null;

/** The choice now: the menu's, else the stored one, else Auto. */
export function themeChoice(): ThemeChoice {
  if (typeof window === 'undefined') return 'auto';
  if (chosen) return chosen;
  try {
    return parseThemeChoice(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

/** The device's media query for dark, where there is one. */
function systemQuery(): MediaQueryList | null {
  try {
    return window.matchMedia?.(SYSTEM_DARK_QUERY) ?? null;
  } catch {
    return null;
  }
}

/** Whether the device is set to dark. */
export function systemDark(): boolean {
  if (typeof window === 'undefined') return false;
  return systemQuery()?.matches ?? false;
}

/** The theme shown now. */
export function currentTheme(): Theme {
  return resolveTheme(themeChoice(), systemDark());
}

/**
 * Writes a choice on the page: `data-theme` on `<html>` (none for Auto) and the theme-color meta
 * tags' colours. The script in the root layout's `<head>` did the first part before the page was
 * first drawn (./theme.ts, `THEME_BOOT_SCRIPT`).
 */
export function applyThemeChoice(choice: ThemeChoice, page: Document = document): void {
  const value = themeAttribute(choice);
  if (value) page.documentElement.setAttribute(THEME_ATTRIBUTE, value);
  else page.documentElement.removeAttribute(THEME_ATTRIBUTE);
  for (const meta of page.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.setAttribute('content', themeColorFor(choice, meta.getAttribute('media')));
  }
}

/** The menu's choice: kept in this browser (Auto is kept as nothing), and shown at once. */
export function chooseTheme(choice: ThemeChoice): void {
  chosen = choice;
  try {
    if (choice === 'auto') window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Not remembered; it still holds on this page.
  }
  applyThemeChoice(choice);
  for (const listener of [...listeners]) listener();
}

/**
 * Hears every change of the theme shown: this page's choice, another tab's (written on this page
 * too), and the device's own setting changing under Auto.
 */
export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      chosen = null;
      applyThemeChoice(themeChoice());
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  const query = systemQuery();
  query?.addEventListener?.('change', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
    query?.removeEventListener?.('change', listener);
  };
}
