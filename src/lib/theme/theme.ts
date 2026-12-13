/**
 * Light or dark (the maintainer's ask of 2026-12-13): the site follows the device's own setting
 * (Auto, the default), or the choice made in the top bar's menu, kept in this browser.
 *
 * The choice is written on the page as `<html data-theme="light">` or `"dark"`, and Auto leaves it
 * off. The CSS reads it (src/app/globals.css): every dark rule holds under `data-theme="dark"`, and
 * under `prefers-color-scheme: dark` unless `data-theme="light"`. The tiny script that sets it
 * before the page is first drawn (`THEME_BOOT_SCRIPT`) and the menu's store (./store.ts) both
 * follow the rules here.
 */

export type ThemeChoice = 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

/** In the menu's order. */
export const THEME_CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark'];

export const DEFAULT_THEME_CHOICE: ThemeChoice = 'auto';

/** Where the choice is kept: "light" or "dark"; nothing for Auto. */
export const THEME_STORAGE_KEY = 'matpilot.theme.v1';

/** The attribute on `<html>` that the CSS reads. */
export const THEME_ATTRIBUTE = 'data-theme';

/** The media query of a device set to dark. */
export const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * The top bar's colour in each theme (globals.css, --surface): the installed app's title bar and a
 * phone browser's address bar (the root layout's theme-color meta tags).
 */
export const THEME_COLORS: Readonly<Record<Theme, string>> = { light: '#ffffff', dark: '#1a1f25' };

/** A stored choice: anything but "light" or "dark", or nothing, is Auto. */
export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  return value === 'light' || value === 'dark' ? value : 'auto';
}

/** The theme shown: the choice, or the device's when the choice is Auto. */
export function resolveTheme(choice: ThemeChoice, systemDark: boolean): Theme {
  if (choice === 'auto') return systemDark ? 'dark' : 'light';
  return choice;
}

/** The value of `data-theme` on `<html>`: none for Auto, so the device's setting decides. */
export function themeAttribute(choice: ThemeChoice): Theme | null {
  return choice === 'auto' ? null : choice;
}

/**
 * The value of a `<meta name="theme-color">` tag that holds for `media`: the chosen theme's colour,
 * or, for Auto, the colour of the theme its media query names (light without one).
 */
export function themeColorFor(choice: ThemeChoice, media: string | null): string {
  if (choice !== 'auto') return THEME_COLORS[choice];
  return THEME_COLORS[media?.includes('dark') ? 'dark' : 'light'];
}

/**
 * The script the root layout puts in `<head>`, so a page opens in the chosen theme with no flash
 * of the other: it runs before the page is first drawn and sets `data-theme` from the stored
 * choice. Storage that cannot be read, or holds anything else, leaves Auto. The site's CSP allows
 * inline scripts (src/lib/csp.ts: the static export inlines Next.js's own).
 */
export const THEME_BOOT_SCRIPT = `try{var t=window.localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")document.documentElement.setAttribute(${JSON.stringify(
  THEME_ATTRIBUTE,
)},t)}catch(e){}`;
