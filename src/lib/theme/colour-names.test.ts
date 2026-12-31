import { beforeEach, describe, expect, it, vi } from 'vitest';

type Store = typeof import('./colour-names');

/** A pretend page's storage and its "storage" events, and the module as a new page loads it. */
async function newPage(stored: Map<string, string>, blocked = false) {
  const heard = new Set<(event: { key: string | null }) => void>();
  const get = (key: string) => {
    if (blocked) throw new Error('blocked');
    return stored.get(key) ?? null;
  };
  vi.stubGlobal('window', {
    localStorage: {
      getItem: get,
      setItem: (key: string, value: string) => {
        get(key);
        stored.set(key, value);
      },
      removeItem: (key: string) => {
        get(key);
        stored.delete(key);
      },
    },
    addEventListener: (_: string, listener: () => void) => heard.add(listener),
    removeEventListener: (_: string, listener: () => void) => heard.delete(listener),
  });
  vi.resetModules();
  const store: Store = await import('./colour-names');
  return { store, tell: (key: string | null) => [...heard].forEach((each) => each({ key })) };
}

describe('the colours’ names switch (ADR 0052)', () => {
  let stored: Map<string, string>;
  beforeEach(() => {
    stored = new Map();
  });

  it('is off until switched on, and kept for the next page', async () => {
    const { store } = await newPage(stored);
    expect(store.colourNames()).toBe(false);
    const listener = vi.fn();
    store.subscribeColourNames(listener);
    store.setColourNames(true);
    expect(store.colourNames()).toBe(true);
    expect(listener).toHaveBeenCalledOnce();
    expect(stored.get(store.COLOUR_NAMES_KEY)).toBe('on');
    expect((await newPage(stored)).store.colourNames()).toBe(true);
    store.setColourNames(false);
    expect(stored.size).toBe(0);
  });

  it('follows another tab', async () => {
    const { store, tell } = await newPage(stored);
    const listener = vi.fn();
    const stop = store.subscribeColourNames(listener);
    store.setColourNames(false);
    stored.set(store.COLOUR_NAMES_KEY, 'on');
    tell('something else');
    expect(store.colourNames()).toBe(false);
    tell(store.COLOUR_NAMES_KEY);
    expect(store.colourNames()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    tell(null);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('works where storage is blocked, for this page', async () => {
    const { store } = await newPage(stored, true);
    expect(store.colourNames()).toBe(false);
    store.setColourNames(true);
    expect(store.colourNames()).toBe(true);
  });
});
