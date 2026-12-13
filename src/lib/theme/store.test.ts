import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyThemeChoice,
  chooseTheme,
  currentTheme,
  subscribeTheme,
  systemDark,
  themeChoice,
} from './store';
import { THEME_COLORS, THEME_STORAGE_KEY } from './theme';

/** A pretend page: its storage and "storage" events, the device's dark setting, and `<html>`. */
function fakePage() {
  const stored = new Map<string, string>();
  const storageListeners = new Set<(event: { key: string | null }) => void>();
  const schemeListeners = new Set<() => void>();
  const attributes = new Map<string, string>();
  const metas = ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'].map((media) => {
    const meta = new Map<string, string>([
      ['media', media],
      ['content', media.includes('dark') ? THEME_COLORS.dark : THEME_COLORS.light],
    ]);
    return {
      getAttribute: (name: string) => meta.get(name) ?? null,
      setAttribute: (name: string, value: string) => void meta.set(name, value),
    };
  });
  const scheme = {
    matches: false,
    addEventListener: (_kind: string, listener: () => void) => schemeListeners.add(listener),
    removeEventListener: (_kind: string, listener: () => void) => schemeListeners.delete(listener),
  };
  const window = {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    },
    matchMedia: (query: string) => {
      expect(query).toBe('(prefers-color-scheme: dark)');
      return scheme;
    },
    addEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      storageListeners.add(listener),
    removeEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      storageListeners.delete(listener),
  };
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => void attributes.set(name, value),
      removeAttribute: (name: string) => void attributes.delete(name),
    },
    querySelectorAll: (selector: string) => {
      expect(selector).toBe('meta[name="theme-color"]');
      return metas;
    },
  };
  return {
    window,
    document,
    stored,
    attributes,
    /** The theme-color meta tags' colours, light's tag first. */
    colors: () => metas.map((meta) => meta.getAttribute('content')),
    /** The device is set to dark, or light. */
    setSystemDark: (dark: boolean) => {
      scheme.matches = dark;
      for (const listener of [...schemeListeners]) listener();
    },
    /** Another tab changed `key`. */
    storageEvent: (key: string | null) => {
      for (const listener of [...storageListeners]) listener({ key });
    },
    listening: () => storageListeners.size + schemeListeners.size,
  };
}

let page: ReturnType<typeof fakePage>;

beforeEach(() => {
  page = fakePage();
  vi.stubGlobal('window', page.window);
  vi.stubGlobal('document', page.document);
  // Forget the choice of the test before: as when another tab clears the site's storage.
  const stop = subscribeTheme(() => undefined);
  page.storageEvent(null);
  stop();
});

describe('the light or dark store', () => {
  it('starts at Auto, showing the device’s theme', () => {
    expect(themeChoice()).toBe('auto');
    expect(currentTheme()).toBe('light');
    page.setSystemDark(true);
    expect(systemDark()).toBe(true);
    expect(currentTheme()).toBe('dark');
  });

  it('reads a choice another visit kept', () => {
    page.stored.set(THEME_STORAGE_KEY, 'dark');
    expect(themeChoice()).toBe('dark');
    expect(currentTheme()).toBe('dark');
    page.stored.set(THEME_STORAGE_KEY, 'purple');
    expect(themeChoice()).toBe('auto');
  });

  it('keeps a choice, writes it on the page at once, and tells whoever listens', () => {
    const heard = vi.fn();
    const stop = subscribeTheme(heard);
    chooseTheme('dark');
    expect(page.stored.get(THEME_STORAGE_KEY)).toBe('dark');
    expect(page.attributes.get('data-theme')).toBe('dark');
    expect(page.colors()).toEqual([THEME_COLORS.dark, THEME_COLORS.dark]);
    expect(currentTheme()).toBe('dark');
    expect(heard).toHaveBeenCalledTimes(1);

    chooseTheme('light');
    page.setSystemDark(true);
    expect(currentTheme()).toBe('light');
    expect(page.attributes.get('data-theme')).toBe('light');
    expect(page.colors()).toEqual([THEME_COLORS.light, THEME_COLORS.light]);

    // Auto is kept as nothing, and leaves the page to the device.
    chooseTheme('auto');
    expect(page.stored.has(THEME_STORAGE_KEY)).toBe(false);
    expect(page.attributes.has('data-theme')).toBe(false);
    expect(page.colors()).toEqual([THEME_COLORS.light, THEME_COLORS.dark]);
    expect(currentTheme()).toBe('dark');
    // Two choices, and the device's change while the choice was light, which a listener re-reads.
    expect(heard).toHaveBeenCalledTimes(4);
    stop();
    expect(page.listening()).toBe(0);
  });

  it('hears the device change its theme under Auto', () => {
    const heard = vi.fn();
    const stop = subscribeTheme(heard);
    page.setSystemDark(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(currentTheme()).toBe('dark');
    stop();
  });

  it('still chooses where storage is blocked, for this page', () => {
    page.window.localStorage.getItem = () => {
      throw new Error('blocked');
    };
    page.window.localStorage.setItem = () => {
      throw new Error('blocked');
    };
    expect(themeChoice()).toBe('auto');
    chooseTheme('dark');
    expect(themeChoice()).toBe('dark');
    expect(page.attributes.get('data-theme')).toBe('dark');
  });

  it('follows another tab’s choice, writing it on this page too, and only for its own key', () => {
    const heard = vi.fn();
    const stop = subscribeTheme(heard);
    page.stored.set(THEME_STORAGE_KEY, 'dark');
    page.storageEvent(THEME_STORAGE_KEY);
    page.storageEvent('matpilot.sound.effects.v1');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(themeChoice()).toBe('dark');
    expect(page.attributes.get('data-theme')).toBe('dark');
    stop();
  });

  it('writes Auto on the page as no attribute', () => {
    page.attributes.set('data-theme', 'dark');
    applyThemeChoice('auto');
    expect(page.attributes.has('data-theme')).toBe(false);
  });
});
