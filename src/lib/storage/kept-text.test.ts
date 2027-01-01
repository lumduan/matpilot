import { describe, expect, it } from 'vitest';
import { KeepWatch } from './keep';
import { KeptText } from './kept-text';

/** A browser's storage, for two windows of the same site; `full` refuses every write. */
function browser() {
  const kept = new Map<string, string>();
  const state = { full: false, writes: 0 };
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, text: string) => {
      if (state.full) throw new Error('QuotaExceededError');
      state.writes += 1;
      kept.set(key, text);
    },
  };
  const watch = new KeepWatch({ storage: () => undefined, hasBeenActive: () => false });
  const open = (made?: (text: string) => string) =>
    new KeptText('k', 'blocks', made, () => storage, watch);
  return { kept, state, watch, open };
}

describe('KeptText', () => {
  it('keeps what was changed here, and nothing that was not', () => {
    const { kept, state, open } = browser();
    const page = open();
    expect(page.read()).toBeNull();
    page.keep('one');
    page.keep('one');
    expect(kept.get('k')).toBe('one');
    expect(state.writes).toBe(1);
  });

  it('leaves another window’s newer text alone until something is changed here', () => {
    const { kept, open } = browser();
    kept.set('k', 'one');
    const older = open();
    const newer = open();
    older.read();
    newer.read();
    newer.keep('two');
    // The older window makes its blocks again in another language: the program is the same.
    older.keep('one');
    expect(kept.get('k')).toBe('two');
    expect(older.news()).toBe('two');
    expect(newer.news()).toBeNull();
    expect(older.read()).toBe('two');
    expect(older.news()).toBeNull();
    older.keep('three');
    expect(newer.news()).toBe('three');
  });

  it('keeps a change made here although another window kept its own meanwhile', () => {
    const { kept, open } = browser();
    kept.set('k', 'one');
    const here = open();
    here.read();
    kept.set('k', 'elsewhere');
    here.keep('here');
    expect(kept.get('k')).toBe('here');
    expect(here.news()).toBeNull();
  });

  it('does not write over newer work for a look around this window', () => {
    const { kept, open } = browser();
    // A capital letter is work, a small one only where somebody looks.
    const page = open((text) => text.replace(/[a-z]/g, ''));
    kept.set('k', 'Aa');
    page.read();
    page.keep('Ab');
    expect(kept.get('k')).toBe('Ab');
    kept.set('k', 'Bz');
    page.keep('Ac');
    expect(kept.get('k')).toBe('Bz');
    expect(page.news()).toBe('Bz');
    page.keep('Cc');
    expect(kept.get('k')).toBe('Cc');
  });

  it('is left as it was when what it read could not be shown', () => {
    const { kept, open } = browser();
    kept.set('k', 'one');
    const page = open();
    page.read();
    kept.set('k', 'from a newer MatPilot');
    page.read();
    page.notShown();
    page.keep('one');
    expect(kept.get('k')).toBe('from a newer MatPilot');
    expect(page.news()).toBe('from a newer MatPilot');
  });

  it('has no news when what was kept has been cleared', () => {
    const { kept, open } = browser();
    kept.set('k', 'one');
    const page = open();
    page.read();
    kept.clear();
    expect(page.news()).toBeNull();
  });

  it('tries again after the browser would not keep it, and says so until it does', () => {
    const { kept, state, watch, open } = browser();
    const page = open();
    page.read();
    page.keep('one');
    state.full = true;
    page.keep('two');
    expect(watch.shown).toEqual(['blocks']);
    expect(page.news()).toBeNull();
    state.full = false;
    // Undone: what is kept is right again, and the notice goes.
    page.keep('one');
    expect(watch.shown).toEqual([]);
    expect(kept.get('k')).toBe('one');
  });
});
