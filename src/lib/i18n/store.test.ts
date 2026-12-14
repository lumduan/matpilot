import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCALE_STORAGE_KEY } from './locales';
import { chooseLocaleHere, currentLocale, resetLocaleStore, subscribeLocale } from './store';

/** A pretend page: its storage, its "storage" events, the device's time zone and languages. */
function fakePage(timeZone = 'Asia/Bangkok') {
  const stored = new Map<string, string>();
  const storageListeners = new Set<(event: { key: string | null }) => void>();
  const reads = { storage: 0, timeZone: 0 };
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => {
        reads.storage += 1;
        return stored.get(key) ?? null;
      },
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
    navigator: { languages: ['en-US'] },
    addEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      storageListeners.add(listener),
    removeEventListener: (_kind: string, listener: (event: { key: string | null }) => void) =>
      storageListeners.delete(listener),
  });
  const format = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(
    () =>
      ({
        resolvedOptions: () => {
          reads.timeZone += 1;
          return { timeZone } as Intl.ResolvedDateTimeFormatOptions;
        },
      }) as Intl.DateTimeFormat,
  );
  /** Another tab changes the choice. */
  const otherTab = (key: string | null, value?: string) => {
    if (key && value) stored.set(key, value);
    for (const listener of [...storageListeners]) listener({ key });
  };
  return { stored, reads, format, otherTab };
}

describe('the language shown here, worked out once (the 2026-12-14 review, P3)', () => {
  beforeEach(() => resetLocaleStore());

  it('reads storage and the time zone once, however often it is asked', () => {
    const page = fakePage();
    for (let i = 0; i < 630; i += 1) expect(currentLocale()).toBe('th');
    expect(page.reads).toEqual({ storage: 1, timeZone: 1 });
  });

  it('follows the language button at once', () => {
    fakePage();
    expect(currentLocale()).toBe('th');
    const heard = vi.fn();
    const stop = subscribeLocale(heard);
    chooseLocaleHere('en');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(currentLocale()).toBe('en');
    stop();
  });

  it('forgets its answer when another tab chooses, with or without a listener here', () => {
    const page = fakePage();
    expect(currentLocale()).toBe('th');
    page.otherTab(LOCALE_STORAGE_KEY, 'en');
    expect(currentLocale()).toBe('en');
    const heard = vi.fn();
    subscribeLocale(heard);
    page.otherTab(LOCALE_STORAGE_KEY, 'th');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(currentLocale()).toBe('th');
  });

  it('keeps its answer when another tab changes something else', () => {
    const page = fakePage();
    expect(currentLocale()).toBe('th');
    page.otherTab('matpilot.theme.v1', 'dark');
    currentLocale();
    expect(page.reads.storage).toBe(1);
    // Storage cleared in another tab (key null): worked out again, here from the time zone.
    page.stored.clear();
    page.otherTab(null);
    expect(currentLocale()).toBe('th');
    expect(page.reads.storage).toBe(2);
  });
});
