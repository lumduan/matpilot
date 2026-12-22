import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { Locale } from '../../i18n/locales';
import { COPY_CACHE_PREFIX, COPY_SETTINGS_CACHE, isCopyCache } from '../../offline/files';
import type { ClipFile, Lesson } from './lessons';
import { LESSONS_CACHE, SavedLessons, type ClipCache, type ClipCaches } from './saved';

const sha256 = async (bytes: ArrayBuffer) =>
  createHash('sha256').update(new Uint8Array(bytes)).digest('hex');

/**
 * Two pretend clips. In a language, each is that language's clip and both captions, as on the
 * list (D5 since 2026-12-18 ~19:00): the captions are shared by the two languages.
 */
const LESSONS: Lesson[] = [
  { unit: 'moves', key: 'u01-moves', seconds: 10 },
  { unit: 'loops', key: 'u02-loops', seconds: 10 },
];
const BYTES: Record<string, Uint8Array<ArrayBuffer>> = {};
const FILES: Record<string, ClipFile> = {};
for (const lesson of LESSONS) {
  for (const kind of ['en.mp4', 'th.mp4', 'en.vtt', 'th.vtt']) {
    const name = `${lesson.key}.${kind}`;
    const bytes = new Uint8Array(new TextEncoder().encode(`${name} bytes`));
    BYTES[name] = bytes;
    FILES[name] = {
      name,
      bytes: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  }
}
const entriesOf = (lesson: Lesson, locale: Locale): ClipFile[] =>
  [`${lesson.key}.en.vtt`, `${lesson.key}.${locale}.mp4`, `${lesson.key}.th.vtt`].map(
    (name) => FILES[name]!,
  );
const bytesOf = (files: readonly ClipFile[]) => files.reduce((sum, file) => sum + file.bytes, 0);
const [moves, loops] = LESSONS as [Lesson, Lesson];

/** Cache Storage in memory: one cache per name, its entries by path. */
class FakeCaches implements ClipCaches {
  readonly stores = new Map<string, Map<string, Response>>();
  /** How many more files the browser will keep: Infinity, or a number to fill up part way. */
  room = Infinity;

  async has(name: string): Promise<boolean> {
    return this.stores.has(name);
  }

  async open(name: string): Promise<ClipCache> {
    if (!this.stores.has(name)) this.stores.set(name, new Map());
    const store = this.stores.get(name)!;
    return {
      match: async (path) => store.get(path)?.clone(),
      put: async (path, response) => {
        if (this.room <= 0) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
        this.room -= 1;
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
  const digest = vi.fn(sha256);
  const watch = { kept: vi.fn(), notKept: vi.fn() };
  const store = new SavedLessons(
    { caches: () => caches, fetch, digest, online: () => online, watch, entriesOf },
    LESSONS,
  );
  return { caches, fetch, digest, watch, store };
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
    expect(await none.save(moves, 'en')).toBe(false);
  });

  it('saves a clip in one language, checked, in a cache of its own, and reads it back', async () => {
    const { store, caches, watch } = setUp();
    const heard: [number, number][] = [];
    store.subscribe(() => {
      const saving = store.view.saving;
      if (saving) heard.push([saving.done, saving.total]);
    });
    expect(await store.save(moves, 'en')).toBe(true);
    expect([...caches.stores.keys()]).toEqual([LESSONS_CACHE]);
    expect(store.view.units).toEqual(new Set(['moves']));
    expect(store.view.languages.get('moves')).toEqual(['en']);
    expect(store.has(moves, 'en')).toBe(true);
    expect(store.has(moves, 'th')).toBe(false);
    expect(store.view.bytes).toBe(bytesOf(entriesOf(moves, 'en')));
    expect(heard.at(-1)?.[0]).toBe(heard.at(-1)?.[1]);
    expect(watch.kept).toHaveBeenCalledWith('clips');
    const files = await store.files(moves, 'en');
    expect([...(files?.keys() ?? [])]).toEqual(entriesOf(moves, 'en').map((file) => file.name));
    // The other language is not saved; nor is another clip.
    expect(await store.files(moves, 'th')).toBeNull();
    expect(await store.files(loops, 'en')).toBeNull();
  });

  it('also saves the other language, counting the shared captions once', async () => {
    const { store, fetch } = setUp();
    await store.save(moves, 'en');
    fetch.mockClear();
    expect(await store.save(moves, 'th')).toBe(true);
    expect(store.view.languages.get('moves')).toEqual(['en', 'th']);
    expect(store.view.units).toEqual(new Set(['moves']));
    expect(store.view.bytes).toBe(bytesOf([...entriesOf(moves, 'en'), FILES['u01-moves.th.mp4']!]));
    expect(await store.files(moves, 'th')).not.toBeNull();
  });

  it('keeps the files a player already fetched whole, without fetching them again', async () => {
    const { store, fetch } = setUp();
    const blobs = new Map(
      entriesOf(moves, 'th').map((file) => [file.name, new Blob([BYTES[file.name]!])]),
    );
    expect(await store.save(moves, 'th', blobs)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(store.view.languages.get('moves')).toEqual(['th']);
  });

  it('does not count a language with a file missing or not as listed', async () => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    const cache = caches.stores.get(LESSONS_CACHE)!;
    const path = '/lessons/u01-moves.en.mp4';
    const kept = cache.get(path)!;
    cache.set(
      path,
      new Response(await kept.blob(), { headers: { 'x-matpilot-sha256': 'f'.repeat(64) } }),
    );
    expect(await store.files(moves, 'en')).toBeNull();
    // Another release's file is only not used: a tab with that release's list may still want it.
    expect(cache.has(path)).toBe(true);
    cache.delete(path);
    await store.refresh();
    expect(store.view.units.has('moves')).toBe(false);
  });

  /** Puts other bytes in a saved file's place, the hash kept beside it still the list's. */
  function alter(caches: FakeCaches, name: string, bytes: BodyInit) {
    caches.stores.get(LESSONS_CACHE)!.set(
      `/lessons/${name}`,
      new Response(bytes, {
        headers: { 'content-type': 'video/mp4', 'x-matpilot-sha256': FILES[name]!.sha256 },
      }),
    );
  }

  it.each([
    ['of the same length', 'X'.repeat(FILES['u01-moves.en.mp4']!.bytes)],
    ['of another length', 'short'],
  ])('hashes the bytes it reads: a file with others %s is not used, and goes', async (_, bytes) => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    await store.save(moves, 'th');
    await store.save(loops, 'en');
    alter(caches, 'u01-moves.en.mp4', bytes);
    expect(await store.files(moves, 'en')).toBeNull();
    // No longer called saved; the other language, and the other clip, are untouched.
    expect(store.has(moves, 'en')).toBe(false);
    expect(caches.stores.get(LESSONS_CACHE)!.has('/lessons/u01-moves.en.mp4')).toBe(false);
    expect(await store.files(moves, 'th')).not.toBeNull();
    expect(await store.files(loops, 'en')).not.toBeNull();
    // So it can be saved again, and then plays from its copy.
    expect(await store.save(moves, 'en')).toBe(true);
    expect(await store.files(moves, 'en')).not.toBeNull();
  });

  it('checks the captions the same way, and saving again puts both languages right', async () => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    await store.save(moves, 'th');
    alter(caches, 'u01-moves.th.vtt', 'X'.repeat(FILES['u01-moves.th.vtt']!.bytes));
    expect(await store.files(moves, 'en')).toBeNull();
    expect(store.view.units.has('moves')).toBe(false);
    expect(await store.save(moves, 'en')).toBe(true);
    expect(store.view.languages.get('moves')).toEqual(['en', 'th']);
  });

  /** A promise the test opens when it likes. */
  function gate() {
    let open = () => {};
    const opened = new Promise<void>((resolve) => (open = resolve));
    return { opened, open: () => open() };
  }

  it.each(['before the save', 'during the save'])(
    'removes no file when a save ran beside the read, begun %s: the right one is there by then',
    async (when) => {
      const { store, caches, digest, fetch } = setUp();
      await store.save(moves, 'en');
      const wrong = 'X'.repeat(FILES['u01-moves.en.mp4']!.bytes);
      alter(caches, 'u01-moves.en.mp4', wrong);
      // The save fetches only once the read has the damaged bytes in hand, and the read goes on
      // only once the save is done.
      const [inHand, saved] = [gate(), gate()];
      digest.mockImplementation(async (bytes) => {
        if (new TextDecoder().decode(bytes) === wrong) {
          inHand.open();
          await saved.opened;
        }
        return sha256(bytes);
      });
      const answer = fetch.getMockImplementation()!;
      fetch.mockImplementation(async (url) => {
        await inHand.opened;
        return answer(url);
      });
      let read: Promise<unknown> | null = null;
      const begin = () => (read ??= store.files(moves, 'en'));
      if (when === 'before the save') begin();
      store.subscribe(() => {
        if (store.view.saving) begin();
      });
      expect(await store.save(moves, 'en')).toBe(true);
      saved.open();
      expect(await read).toBeNull();
      expect(store.has(moves, 'en')).toBe(true);
      expect(await store.files(moves, 'en')).not.toBeNull();
    },
  );

  it('says saving needs the internet when it is offline, and keeps nothing', async () => {
    const { store, caches, watch } = setUp({ online: false });
    expect(await store.save(moves, 'th')).toBe(false);
    expect(store.view.failed).toEqual({ unit: 'moves', locale: 'th', why: 'offline' });
    expect(caches.stores.get(LESSONS_CACHE)?.size ?? 0).toBe(0);
    expect(watch.notKept).not.toHaveBeenCalled();
  });

  it('tells the notice of work not kept when the browser would not keep it, and leaves no half', async () => {
    const { store, caches, watch } = setUp();
    caches.room = 0;
    expect(await store.save(moves, 'en')).toBe(false);
    expect(watch.notKept).toHaveBeenCalledWith('clips');
    expect(store.view.failed).toEqual({ unit: 'moves', locale: 'en', why: 'space' });
    expect(caches.stores.get(LESSONS_CACHE)?.size ?? 0).toBe(0);
  });

  it('keeps the captions the saved language needs when the other language does not fit', async () => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    // Room for the first file of the Thai save (the English captions, again), not its clip.
    caches.room = 1;
    expect(await store.save(moves, 'th')).toBe(false);
    expect(store.view.failed).toMatchObject({ locale: 'th', why: 'space' });
    expect(store.view.languages.get('moves')).toEqual(['en']);
    expect(await store.files(moves, 'en')).not.toBeNull();
  });

  it('refuses a file that is not the one on the list', async () => {
    const { store, fetch } = setUp();
    fetch.mockImplementation(async () => new Response('something else'));
    expect(await store.save(moves, 'en')).toBe(false);
    expect(store.view.failed).toEqual({ unit: 'moves', locale: 'en', why: 'device' });
  });

  it('removes one clip in every language, or all of them, freeing their space', async () => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    await store.save(moves, 'th');
    await store.save(loops, 'th');
    expect(store.view.units.size).toBe(2);
    await store.remove(moves);
    expect([...store.view.units]).toEqual(['loops']);
    expect(caches.stores.get(LESSONS_CACHE)?.size).toBe(3);
    await store.removeAll();
    expect(store.view.units.size).toBe(0);
    expect(store.view.bytes).toBe(0);
    expect(caches.stores.has(LESSONS_CACHE)).toBe(false);
  });

  it('keeps them when the offline copy is removed, or taken back for everyone (ADR 0024 D9)', async () => {
    const { store, caches } = setUp();
    await store.save(moves, 'en');
    // The offline copy's caches beside them: two builds' files and the worker's setting.
    await caches.open(`${COPY_CACHE_PREFIX}0123456789abcdef`);
    await caches.open(`${COPY_CACHE_PREFIX}fedcba9876543210`);
    await caches.open(COPY_SETTINGS_CACHE);
    // What "Remove the copy" deletes (src/lib/offline/sw.ts), then D9's way back: the setting too.
    for (const name of [...caches.stores.keys()]) {
      if (isCopyCache(name) || name === COPY_SETTINGS_CACHE) await caches.delete(name);
    }
    expect([...caches.stores.keys()]).toEqual([LESSONS_CACHE]);
    await store.refresh();
    expect([...store.view.units]).toEqual(['moves']);
    expect(store.view.bytes).toBe(bytesOf(entriesOf(moves, 'en')));
    // It still plays from its copy, each file checked against the list as it is read.
    const files = await store.files(moves, 'en');
    expect([...(files?.keys() ?? [])]).toEqual(entriesOf(moves, 'en').map((file) => file.name));
  });

  it('saves all the clips not saved yet in a language, one after another, saying which', async () => {
    const { store } = setUp();
    await store.save(moves, 'en');
    expect(store.bytesToSave('en')).toBe(bytesOf(entriesOf(loops, 'en')));
    expect(store.bytesToSave('th')).toBe(
      bytesOf(entriesOf(moves, 'th')) + bytesOf(entriesOf(loops, 'th')),
    );
    const clips: [number, number, Locale][] = [];
    store.subscribe(() => {
      const saving = store.view.saving;
      if (saving) clips.push([saving.clip, saving.clips, saving.locale]);
    });
    await store.saveAll('en');
    expect(clips.every(([clip, of, locale]) => clip === 1 && of === 1 && locale === 'en')).toBe(
      true,
    );
    expect(store.view.units).toEqual(new Set(['moves', 'loops']));
    expect(store.view.saving).toBeNull();
    expect(store.bytesToSave('en')).toBe(0);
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
    await store.saveAll('th');
    expect([...store.view.units]).toEqual(['moves']);
  });
});
