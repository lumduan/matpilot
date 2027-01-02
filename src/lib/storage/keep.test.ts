import { describe, expect, it, vi } from 'vitest';
import { KeepWatch, forgetText, keepText, setWithRoom } from './keep';
import { askToKeep } from './persist';

const storage = (kept = false, granted = true) => ({
  persist: vi.fn(async () => granted),
  persisted: vi.fn(async () => kept),
});

function watch(active = true, asker = storage()) {
  const env = { storage: () => asker, hasBeenActive: vi.fn(() => active) };
  return { watch: new KeepWatch(env), asker, env };
}

const full = () => ({
  setItem: () => {
    throw new DOMException('full', 'QuotaExceededError');
  },
});

describe('a full storage', () => {
  /** A storage that is full until the older copies are gone. */
  const crowded = (still = false) => {
    const kept = new Map([['matpilot.blocks.last.v1', 'older programs']]);
    return {
      kept,
      storage: () => ({
        getItem: (key: string) => kept.get(key) ?? null,
        removeItem: (key: string) => void kept.delete(key),
        setItem: (key: string, text: string) => {
          if (still || kept.has('matpilot.blocks.last.v1')) throw new DOMException('full');
          kept.set(key, text);
        },
      }),
    };
  };

  it('lets go of the older programs to keep the work of now, and says nothing', () => {
    const { watch: keep } = watch();
    const { kept, storage: local } = crowded();
    expect(keepText('matpilot.learn.progress.v1', 'stars', 'progress', keep, local)).toBe(true);
    expect([...kept]).toEqual([['matpilot.learn.progress.v1', 'stars']]);
    expect(keep.shown).toEqual([]);
  });

  it('lets go of them for what has words of its own too, and throws when that is not enough', () => {
    const { kept, storage: local } = crowded();
    setWithRoom('matpilot.learn.own.v1', 'a level', local);
    expect([...kept]).toEqual([['matpilot.learn.own.v1', 'a level']]);
    expect(() => setWithRoom('k', 'v', crowded(true).storage)).toThrow('full');
    const full = () => ({
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => {
        throw new DOMException('full');
      },
    });
    expect(() => setWithRoom('k', 'v', full)).toThrow('full');
  });

  it('says so when even that is not enough', () => {
    const { watch: keep } = watch();
    expect(keepText('k', 'v', 'blocks', keep, crowded(true).storage)).toBe(false);
    expect(keep.shown).toEqual(['blocks']);
  });
});

describe('the notice for work the browser did not keep (ADR 0031, D2)', () => {
  it('names each kind of work once, until it is put away', () => {
    const { watch: keep } = watch();
    const heard = vi.fn();
    keep.subscribe(heard);
    expect(keepText('k', 'v', 'blocks', keep, full)).toBe(false);
    keepText('k', 'v', 'blocks', keep, full);
    keepText('k', 'v', 'robots', keep, full);
    expect(keep.shown).toEqual(['blocks', 'robots']);
    expect(heard).toHaveBeenCalledTimes(2);
    const before = keep.shown;
    keep.notKept('blocks');
    expect(keep.shown).toBe(before);
    keep.dismiss();
    expect(keep.shown).toEqual([]);
    // Put away: said again on this page only for another kind of work.
    keep.notKept('blocks');
    expect(keep.shown).toEqual([]);
    keep.notKept('mats');
    expect(keep.shown).toEqual(['mats']);
  });

  it('drops a kind of work the browser keeps again', () => {
    const { watch: keep } = watch();
    keep.notKept('progress');
    keep.notKept('paths');
    const store = new Map<string, string>();
    const ok = () => ({ setItem: (key: string, value: string) => void store.set(key, value) });
    expect(keepText('key', 'text', 'progress', keep, ok)).toBe(true);
    expect(store.get('key')).toBe('text');
    expect(keep.shown).toEqual(['paths']);
  });

  it('notices storage that cannot even be reached', () => {
    const { watch: keep } = watch();
    const blocked = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    expect(keepText('k', 'v', 'progress', keep, blocked)).toBe(false);
    expect(keep.shown).toEqual(['progress']);
    expect(forgetText('k', blocked)).toBe(false);
  });
});

describe('asking the browser to keep the storage for good (ADR 0031, D3)', () => {
  it('asks once a page, at the first save after the page was used', async () => {
    const { watch: keep, asker, env } = watch(false);
    keep.kept('blocks');
    // A save as the page opens (nothing pressed yet) does not ask.
    expect(asker.persist).not.toHaveBeenCalled();
    expect(keep.asked).toBeNull();
    env.hasBeenActive.mockReturnValue(true);
    keep.kept('progress');
    expect(await keep.asked).toBe(true);
    keep.kept('progress');
    keep.kept('robots');
    expect(asker.persist).toHaveBeenCalledTimes(1);
  });

  it('does not ask a browser that already keeps it, and copes with one that cannot', async () => {
    const already = storage(true);
    expect(await askToKeep(already)).toBe(true);
    expect(already.persist).not.toHaveBeenCalled();
    const no = storage(false, false);
    expect(await askToKeep(no)).toBe(false);
    expect(await askToKeep(undefined)).toBeNull();
    expect(
      await askToKeep({
        persist: () => Promise.reject(new Error('no')),
        persisted: () => Promise.reject(new Error('no')),
      }),
    ).toBeNull();
  });
});
