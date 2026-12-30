/**
 * "Colours' names" (ADR 0052): whether MatPilot writes each colour's name beside it, for somebody
 * who cannot tell some colours apart. Off until switched on in the top bar's light or dark menu
 * (src/components/ThemeMenu.tsx), and kept in this browser, as the theme is (./store.ts): the same
 * in every tab, and still working where storage is blocked (the choice then lasts for this page).
 *
 * What reads it: a Learn level's 3D view (../learn/colour-tags.ts), the colours on the blocks
 * (../blocks/colour-names.ts) and the level maker's colour buttons. Only what is drawn for the
 * eyes: never the picture the simulated colour sensor reads.
 */

/** Where the choice is kept: `on`, or nothing. */
export const COLOUR_NAMES_KEY = 'matpilot.colourNames.v1';

const ON = 'on';

const listeners = new Set<() => void>();
/** This page's own choice, so the switch still works where storage is blocked. */
let chosen: boolean | null = null;

/** Whether the colours' names are shown now. */
export function colourNames(): boolean {
  if (typeof window === 'undefined') return false;
  if (chosen !== null) return chosen;
  try {
    return window.localStorage.getItem(COLOUR_NAMES_KEY) === ON;
  } catch {
    return false;
  }
}

/** The switch: kept in this browser, and heard at once by everything that shows a colour. */
export function setColourNames(on: boolean): void {
  chosen = on;
  try {
    if (on) window.localStorage.setItem(COLOUR_NAMES_KEY, ON);
    else window.localStorage.removeItem(COLOUR_NAMES_KEY);
  } catch {
    // Not remembered; it still holds on this page.
  }
  for (const listener of [...listeners]) listener();
}

/** Hears every change of the switch, this page's or another tab's. */
export function subscribeColourNames(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === COLOUR_NAMES_KEY) {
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
