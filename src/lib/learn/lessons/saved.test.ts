import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { ClipFile, Lesson } from './lessons';
import { LESSONS_CACHE, SavedLessons, type ClipCache, type ClipCaches } from './saved';

const sha256 = async (bytes: ArrayBuffer) =>
  createHash('sha256').update(new Uint8Array(bytes)).digest('hex');

/** Two pretend clips, each of two files, and their bytes. */
const LESSONS: Lesson[] = [
  { unit: 'moves', key: 'u01-moves', seconds: 10 },
  { unit: 'loops', key: 'u02-loops', seconds: 10 },
];
const BYTES: Record<string, Uint8Array<ArrayBuffer>> = {};
const ENTRIES: Record<string, ClipFile[]> = {};
for (const lesson of LESSONS) {
  ENTRIES[lesson.unit] = ['mp4', 'en.m4a'].map((kind) => {
    const name = `${lesson.key}.${kind}`;
    const bytes = new Uint8Array(new TextEncoder().encode(`${name} bytes`));
    BYTES[name] = bytes;
    return {
      name,
      bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  });
}
const [moves, loops] = LESSONS as [Lesson, Lesson];

/** Cache Storage in memory: one cache per name, its entries by path. */
class FakeCaches implements ClipCaches {
  readonly stores = new Map<string, Map<string, Response>>();
  full = false;

  async has(name: string): Promise<boolean> {
    return this.stores.has(name);
  }

  async open(name: string): Promise<ClipCache> {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    const store = this.stores.get(name)!;
    return {
      match: async (path) => store.get(path)?.clone(),
      put: async (path, response) => {
        if (this.full) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
        store.set(path, response);
      },
      delete: async (path) => store.delete(path),
      keys: async () => [...store.keys()].map((path) => ({ url: `https://matpilot.org${path}` })),
    };
  }

  async delete(name: string): Promise<boolean> {
    return this.stores.delete(name);
  }
}

function setUp({ online = true }: { online?: boolean } = {}) {
  const caches = new FakeCaches();
  const fetch = vi.fn(async (url: string) => {
    if (!online) throw new TypeError('Failed to fetch');
    const bytes = BYTES[url.replace('/lessons/', '')];
    return bytes ? new Response(bytes) : new Response('no', { status: 404 });
  });
  const watch = { kept: vi.fn(), notKept: vi.fn() };
  const store = new SavedLessons(
    {
      caches: () => caches,
      fetch,
      digest: sha256,
      online: () => online,
      watch,
      entriesOf: (lesson) => ENTRIES[lesson.unit]!,
    },
    LESSONS,
  );
  return { caches, fetch, watch, store };
}

describe('lesson clips saved on this device (ADR 0030 D8)', () => {
  it('starts with none, and knows when the browser cannot keep any', async () => {
    const { store } = setUp();
    await store.refresh();
    expect(store.view).toMatchObject({ ready: true, possible: true, bytes: 0 });
    expect(store.view.units.size).toBe(0);
    const none = new SavedLessons(
      {
        caches: () => undefined,
        fetch: vi.fn(),
        digest: sha256,
        online: () => true,
        watch: { kept: vi.fn(), notKept: vi.fn() },
      },
      LESSONS,
    );
    expect(none.view.possible).toBe(false);
    expect(await none.save(moves)).toBe(false);
  });

  it('saves a clip’s files, checked, in a cache of their own, and reads them back', async () => {
    const { store, caches, watch } = setUp();
    const heard: [number, number][] = [];
    store.subscribe(() => {
      const saving = store.view.saving;
      if (saving) heard.push([saving.done, saving.total]);
    });
    expect(await store.save(moves)).toBe(true);
    expect([...caches.stores.keys()]).toEqual([LESSONS_CACHE]);
    expect(store.view.units).toEqual(new Set(['moves']));
    expect(store.view.bytes).toBe(ENTRIES.moves!.reduce((sum, file) => sum + file.bytes, 0));
    expect(heard.at(-1)?.[0]).toBe(heard.at(-1)?.[1]);
    expect(watch.kept).toHaveBeenCalledWith('clips');
    const files = await store.files(moves);
    expect([...(files?.keys() ?? [])]).toEqual(ENTRIES.moves!.map((file) => file.name));
    expect(await store.files(loops)).toBeNull();
  });

  it('keeps the files a player already fetched whole, without fetching them again', async () => {
    const { store, fetch } = setUp();
    const blobs = new Map(ENTRIES.moves!.map((file) => [file.name, new Blob([BYTES[file.name]!])]));
    expect(await store.save(moves, blobs)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(store.view.units.has('moves')).toBe(true);
  });

  it('does not count a clip with a file missing or not as listed', async () => {
    const { store, caches } = setUp();
    await store.save(moves);
    const cache = caches.stores.get(LESSONS_CACHE)!;
    const [first] = ENTRIES.moves!;
    const kept = cache.get(`/lessons/${first!.name}`)!;
    cache.set(
      `/lessons/${first!.name}`,
      new Response(await kept.blob(), { headers: { 'x-matpilot-sha256': 'f'.repeat(64) } }),
    );
    expect(await store.files(moves)).toBeNull();
    cache.delete(`/lessons/${first!.name}`);
    await store.refresh();
    expect(store.view.units.has('moves')).toBe(false);
  });

  it('says saving needs the internet when it is offline, and keeps nothing', async () => {
    const { store, caches, watch } = setUp({ online: false });
    expect(await store.save(moves)).toBe(false);
    expect(store.view.failed).toEqual({ unit: 'moves', why: 'offline' });
    expect(caches.stores.get(LESSONS_CACHE)?.size ?? 0).toBe(0);
    expect(watch.notKept).not.toHaveBeenCalled();
  });

  it('tells the notice of work not kept when the browser would not keep it, and leaves no half', async () => {
    const { store, caches, watch } = setUp();
    caches.full = true;
    expect(await store.save(moves)).toBe(false);
    expect(watch.notKept).toHaveBeenCalledWith('clips');
    expect(store.view.failed).toEqual({ unit: 'moves', why: 'space' });
    expect(caches.stores.get(LESSONS_CACHE)?.size ?? 0).toBe(0);
  });

  it('refuses a file that is not the one on the list', async () => {
    const { store, fetch } = setUp();
    fetch.mockImplementation(async () => new Response('something else'));
    expect(await store.save(moves)).toBe(false);
    expect(store.view.failed).toEqual({ unit: 'moves', why: 'device' });
  });

  it('removes one clip, or all of them, freeing their space', async () => {
    const { store, caches } = setUp();
    await store.save(moves);
    await store.save(loops);
    expect(store.view.units.size).toBe(2);
    await store.remove(moves);
    expect([...store.view.units]).toEqual(['loops']);
    await store.removeAll();
    expect(store.view.units.size).toBe(0);
    expect(store.view.bytes).toBe(0);
    expect(caches.stores.has(LESSONS_CACHE)).toBe(false);
  });

  it('saves all the clips not saved yet, one after another, saying which', async () => {
    const { store } = setUp();
    await store.save(moves);
    expect(store.bytesToSave()).toBe(ENTRIES.loops!.reduce((sum, file) => sum + file.bytes, 0));
    const clips: [number, number][] = [];
    store.subscribe(() => {
      const saving = store.view.saving;
      if (saving) clips.push([saving.clip, saving.clips]);
    });
    await store.saveAll();
    expect(clips.every(([clip, of]) => clip === 1 && of === 1)).toBe(true);
    expect(store.view.units).toEqual(new Set(['moves', 'loops']));
    expect(store.view.saving).toBeNull();
    expect(store.bytesToSave()).toBe(0);
  });

  it('stops saving all when asked, keeping what was already saved', async () => {
    const { store } = setUp();
    let stopped = false;
    store.subscribe(() => {
      if (store.view.saving?.unit === 'loops' && !stopped) {
        stopped = true;
        store.stop();
      }
    });
    await store.saveAll();
    expect([...store.view.units]).toEqual(['moves']);
  });
});
