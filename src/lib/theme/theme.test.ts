import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseThemeChoice,
  resolveTheme,
  THEME_BOOT_SCRIPT,
  THEME_CHOICES,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  themeAttribute,
  themeColorFor,
  type ThemeChoice,
} from './theme';

describe('the light or dark choice', () => {
  it('is Auto unless light or dark was kept', () => {
    expect(parseThemeChoice('light')).toBe('light');
    expect(parseThemeChoice('dark')).toBe('dark');
    expect(parseThemeChoice(null)).toBe('auto');
    expect(parseThemeChoice(undefined)).toBe('auto');
    expect(parseThemeChoice('auto')).toBe('auto');
    expect(parseThemeChoice('Dark')).toBe('auto');
    expect(parseThemeChoice('{"theme":"dark"}')).toBe('auto');
  });

  it('shows the device’s theme under Auto, and the choice otherwise', () => {
    const shown = (choice: ThemeChoice) => [
      resolveTheme(choice, false),
      resolveTheme(choice, true),
    ];
    expect(shown('auto')).toEqual(['light', 'dark']);
    expect(shown('light')).toEqual(['light', 'light']);
    expect(shown('dark')).toEqual(['dark', 'dark']);
  });

  it('is written on the page only when chosen', () => {
    expect(themeAttribute('auto')).toBeNull();
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
  });

  it('is offered as Auto, Light, Dark', () => {
    expect(THEME_CHOICES).toEqual(['auto', 'light', 'dark']);
    expect(THEME_STORAGE_KEY).toBe('matpilot.theme.v1');
  });

  it('gives the title bar the chosen theme’s colour, or each meta tag its own under Auto', () => {
    const light = '(prefers-color-scheme: light)';
    const dark = '(prefers-color-scheme: dark)';
    expect(themeColorFor('auto', light)).toBe(THEME_COLORS.light);
    expect(themeColorFor('auto', dark)).toBe(THEME_COLORS.dark);
    expect(themeColorFor('auto', null)).toBe(THEME_COLORS.light);
    expect(themeColorFor('dark', light)).toBe(THEME_COLORS.dark);
    expect(themeColorFor('light', dark)).toBe(THEME_COLORS.light);
  });
});

/** The boot script run as the browser runs it, with a pretend page. */
function boot(stored: string | null | Error): Map<string, string> {
  const attributes = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => {
        if (stored instanceof Error) throw stored;
        return key === THEME_STORAGE_KEY ? stored : null;
      },
    },
  });
  vi.stubGlobal('document', {
    documentElement: { setAttribute: (name: string, value: string) => attributes.set(name, value) },
  });
  // The script is the string the root layout puts in <head>: run it, as the browser does.
  new Function(THEME_BOOT_SCRIPT)();
  return attributes;
}

describe('the script that draws the page in the chosen theme from the start', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('puts a kept choice on <html>', () => {
    expect(boot('dark').get('data-theme')).toBe('dark');
    expect(boot('light').get('data-theme')).toBe('light');
  });

  it('leaves Auto, and the device’s setting, when nothing or something else is kept', () => {
    expect(boot(null).size).toBe(0);
    expect(boot('auto').size).toBe(0);
    expect(boot('"><script>').size).toBe(0);
  });

  it('never stops the page where storage is blocked', () => {
    expect(() => boot(new Error('blocked'))).not.toThrow();
    expect(boot(new Error('blocked')).size).toBe(0);
  });

  it('is one short line with nothing to close the script tag early', () => {
    expect(THEME_BOOT_SCRIPT).not.toMatch(/[\n<]/);
    expect(THEME_BOOT_SCRIPT.length).toBeLessThan(200);
  });
});
