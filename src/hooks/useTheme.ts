'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  applyThemeChoice,
  chooseTheme,
  currentTheme,
  subscribeTheme,
  themeChoice,
} from '@/lib/theme/store';
import type { Theme, ThemeChoice } from '@/lib/theme/theme';

/**
 * Light, dark or Auto (src/lib/theme/): the choice, the theme shown, and the menu's way to choose,
 * the same in every tab. The built page and hydration have Auto and light; the page itself was
 * already drawn in the chosen theme by the script in the root layout's `<head>`.
 */
export function useTheme(): {
  readonly choice: ThemeChoice;
  readonly theme: Theme;
  readonly choose: (choice: ThemeChoice) => void;
} {
  const choice = useSyncExternalStore(subscribeTheme, themeChoice, () => 'auto' as const);
  const theme = useShownTheme();
  // The theme-color meta tags, which the script in `<head>` leaves alone: read from the store,
  // not from `choice`, which is still Auto while the page hydrates.
  useEffect(() => applyThemeChoice(themeChoice()), []);
  return { choice, theme, choose: chooseTheme };
}

/** The theme shown, light or dark, for what draws its own colours (the plotter's canvas). */
export function useShownTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, currentTheme, () => 'light' as const);
}
