/**
 * Lesson clips kept on this device, on request ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)
 * D8 as changed by the maintainer's ask of 2026-12-18 15:38): "users should be able to download
 * clips to keep on the device for offline, or not download, as they like; and be able to clear
 * the clips to save space."
 *
 * A clip is kept per language (since 2026-12-18 ~19:00, D5: one file per language, its voice in
 * it): the language's clip and both languages' captions, each checked against its SHA-256 on the
 * list (./clips.json), in a cache of their own in Cache Storage, {@link LESSONS_CACHE}: never the
 * offline copy's caches, which keep only the build's listed files and are cleared with it (ADR
 * 0024). The other language can be kept too. The player reads a saved clip from here into the
 * page's memory and plays it from a `blob:` address (./source.ts). Saving asks the browser to keep
 * the site's storage for good (../../storage/persist.ts, through the keep watch, ADR 0031), and a
 * save the browser would not keep (its storage full or turned off) is said by the one notice of
 * work not kept (../../storage/keep.ts).
 */
import { sha256Hex } from '../../offline/save';
import { keepWatch, type KeepWatch } from '../../storage/keep';
import { CLIP_LOCALES, LESSONS, type ClipFile, type ClipLocale, type Lesson } from './lessons';
import {
  ClipError,
  clipEntries,
  contentTypeOf,
  failureOf,
  fetchClip,
  type ClipBlobs,
  type ClipFailure,
  type FetchEnv,
} from './source';

/**
 * The saved clips' cache. Never one of the offline copy's (`isCopyCache` in
 * ../../offline/files.ts), so removing the copy, or ADR 0024 D9's way back, keeps the clips.
 */
export const LESSONS_CACHE = 'matpilot-lessons';

/** The header a saved file keeps its SHA-256 in: which file it was saved as, no proof of its bytes. */
const HASH_HEADER = 'x-matpilot-sha256';

/** The parts of Cache Storage the store uses (a fake in the tests). */
export interface ClipCache {
  match(request: string): Promise<Response | undefined>;
  put(request: string, response: Response): Promise<void>;
  delete(request: string): Promise<boolean>;
  keys(): Promise<readonly { readonly url: string }[]>;
}

export interface ClipCaches {
  has(name: string): Promise<boolean>;
  open(name: string): Promise<ClipCache>;
  delete(name: string): Promise<boolean>;
}

export interface SavedEnv extends FetchEnv {
  /** Always there: a browser with Cache Storage is at an address that has Web Crypto too. */
  readonly digest: NonNullable<FetchEnv['digest']>;
  /** `window.caches`, or undefined where the browser has none (an http:// address). */
  readonly caches: () => ClipCaches | undefined;
  /** Whether the browser says it is online. */
  readonly online: () => boolean;
  /** The one notice of work not kept, which also asks to keep the storage for good. */
  readonly watch: Pick<KeepWatch, 'kept' | 'notKept'>;
  /** A clip's files in a language on the list (the tests give their own). */
  readonly entriesOf?: (lesson: Lesson, locale: ClipLocale) => readonly ClipFile[];
}

/** What saving is doing: one clip in one language, or all of them one after another. */
export interface Saving {
  /** The unit whose clip is being saved now, and its language. */
  readonly unit: string;
  readonly locale: ClipLocale;
  readonly done: number;
  readonly total: number;
  /** Saving all: which clip of how many. */
  readonly clip: number;
  readonly clips: number;
}

export interface SavedView {
  /** False until the saved clips have been read (and where there is no Cache Storage). */
  readonly ready: boolean;
  /** Whether this browser can keep clips at all. */
  readonly possible: boolean;
  /** The units with a clip saved, in one language or both. */
  readonly units: ReadonlySet<string>;
  /** The languages saved, by unit. */
  readonly languages: ReadonlyMap<string, readonly ClipLocale[]>;
  /** All their bytes (both captions counted once a clip). */
  readonly bytes: number;
  readonly saving: Saving | null;
  /** The last save that failed, and why: 'space' when the browser would not keep it. */
  readonly failed: {
    readonly unit: string;
    readonly locale: ClipLocale;
    readonly why: ClipFailure | 'space';
  } | null;
}

/** The path a saved file is kept under: its address on this site. */
const keyOf = (name: string) => `/lessons/${name}`;

/** The name of the file a cached request is for, from its URL. */
const nameOf = (url: string) =>
  decodeURIComponent(new URL(url, 'https://x').pathname).replace(/^\/lessons\//, '');

/** The clips this device keeps: read, saved, removed; it tells its listeners of every change. */
export class SavedLessons {
  #view: SavedView;
  readonly #listeners = new Set<() => void>();
  /** Stops the save going on; null when none is. */
  #stop: AbortController | null = null;
  /** How many clips' saves have begun. */
  #saves = 0;

  constructor(
    private readonly env: SavedEnv,
    private readonly lessons: readonly Lesson[] = LESSONS,
  ) {
    this.#view = {
      ready: false,
      possible: env.caches() !== undefined,
      units: new Set(),
      languages: new Map(),
      bytes: 0,
      saving: null,
      failed: null,
    };
  }

  get view(): SavedView {
    return this.#view;
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Reads which clips are saved: a language counts only with every one of its files. */
  async refresh(): Promise<void> {
    const cache = await this.#cache();
    if (!cache) {
      return this.#set({ ready: true, units: new Set(), languages: new Map(), bytes: 0 });
    }
    let names: Set<string>;
    try {
      names = new Set((await cache.keys()).map((request) => nameOf(request.url)));
    } catch {
      names = new Set();
    }
    const languages = new Map<string, ClipLocale[]>();
    let bytes = 0;
    for (const lesson of this.lessons) {
      const saved = CLIP_LOCALES.filter((locale) =>
        this.#entries(lesson, locale).every((file) => names.has(file.name)),
      );
      if (saved.length === 0) continue;
      languages.set(lesson.unit, saved);
      const files = new Map(
        saved.flatMap((locale) => this.#entries(lesson, locale)).map((file) => [file.name, file]),
      );
      bytes += [...files.values()].reduce((sum, file) => sum + file.bytes, 0);
    }
    this.#set({ ready: true, units: new Set(languages.keys()), languages, bytes });
  }

  /** Whether a clip is saved in a language. */
  has(lesson: Lesson, locale: ClipLocale): boolean {
    return this.#view.languages.get(lesson.unit)?.includes(locale) ?? false;
  }

  /**
   * A saved clip's files in a language, read into the page's memory (WebKit is known to refuse
   * media from blobs backed by a file), or null when not (wholly) saved. The bytes read are hashed
   * and must be the list's: the hash kept beside a file says only what was saved, not what is
   * there now. A file saved as the list's whose bytes are not it is damaged: it goes, so the clip
   * is no longer called saved and can be saved again.
   */
  async files(lesson: Lesson, locale: ClipLocale): Promise<ClipBlobs | null> {
    // A save beside this read may put the right file where a damaged one was read.
    const alone = this.#stop === null;
    const saves = this.#saves;
    const cache = await this.#cache();
    if (!cache) return null;
    const blobs = new Map<string, Blob>();
    for (const file of this.#entries(lesson, locale)) {
      const saved = await cache.match(keyOf(file.name));
      if (!saved || saved.headers.get(HASH_HEADER) !== file.sha256) return null;
      const bytes = await saved.arrayBuffer();
      if (bytes.byteLength !== file.bytes || (await this.env.digest(bytes)) !== file.sha256) {
        if (alone && this.#saves === saves) {
          await cache.delete(keyOf(file.name)).catch(() => false);
          await this.refresh();
        }
        return null;
      }
      blobs.set(
        file.name,
        new Blob([bytes], {
          type: saved.headers.get('content-type')?.split(';')[0] || contentTypeOf(file.name),
        }),
      );
    }
    return blobs;
  }

  /**
   * Saves a clip in a language: its files from `blobs` when the player already has them (a clip
   * fetched whole), else fetched and checked. True when it is saved.
   */
  async save(lesson: Lesson, locale: ClipLocale, blobs: ClipBlobs | null = null): Promise<boolean> {
    if (this.#view.saving) return false;
    this.#stop = new AbortController();
    const ok = await this.#saveOne(lesson, locale, blobs, 1, 1, this.#stop.signal);
    this.#stop = null;
    this.#set({ saving: null });
    await this.refresh();
    return ok;
  }

  /** Saves every clip not yet saved in a language, one after another, until one fails or stop(). */
  async saveAll(locale: ClipLocale): Promise<void> {
    if (this.#view.saving) return;
    const todo = this.lessons.filter((lesson) => !this.has(lesson, locale));
    this.#stop = new AbortController();
    const signal = this.#stop.signal;
    for (const [index, lesson] of todo.entries()) {
      if (signal.aborted) break;
      if (!(await this.#saveOne(lesson, locale, null, index + 1, todo.length, signal))) break;
      await this.refresh();
    }
    this.#stop = null;
    this.#set({ saving: null });
    await this.refresh();
  }

  /** Stops saving: the clip being saved is not kept. */
  stop(): void {
    this.#stop?.abort();
  }

  /** The bytes of the clips not yet saved in a language: what "Save all" takes. */
  bytesToSave(locale: ClipLocale): number {
    return this.lessons
      .filter((lesson) => !this.has(lesson, locale))
      .reduce((sum, lesson) => sum + this.#bytes(lesson, locale), 0);
  }

  /** Removes a clip, in every language, from this device. */
  async remove(lesson: Lesson): Promise<void> {
    const cache = await this.#cache();
    if (cache) {
      for (const locale of CLIP_LOCALES) {
        for (const file of this.#entries(lesson, locale))
          await cache.delete(keyOf(file.name)).catch(() => false);
      }
    }
    await this.refresh();
  }

  /** Removes every saved clip: their cache goes. */
  async removeAll(): Promise<void> {
    this.stop();
    await this.env
      .caches()
      ?.delete(LESSONS_CACHE)
      .catch(() => false);
    await this.refresh();
  }

  async #saveOne(
    lesson: Lesson,
    locale: ClipLocale,
    blobs: ClipBlobs | null,
    clip: number,
    clips: number,
    signal: AbortSignal,
  ): Promise<boolean> {
    this.#saves += 1;
    const cache = await this.#cache(true);
    if (!cache) return false;
    const entries = this.#entries(lesson, locale);
    const progress = (done: number, total: number) =>
      this.#set({
        saving: { unit: lesson.unit, locale, done, total, clip, clips },
        failed: null,
      });
    let files: ClipBlobs;
    try {
      files =
        blobs && entries.every((file) => blobs.has(file.name))
          ? blobs
          : await fetchClip(entries, this.env, progress, signal);
    } catch (error) {
      if (signal.aborted) return false;
      this.#set({
        failed: { unit: lesson.unit, locale, why: failureOf(error, this.env.online()) },
      });
      return false;
    }
    // Stopped while it was fetched: nothing of it is kept.
    if (signal.aborted) return false;
    const kept: string[] = [];
    try {
      for (const file of entries) {
        const blob = files.get(file.name);
        if (!blob) throw new ClipError('device', `${file.name} is missing`);
        await cache.put(
          keyOf(file.name),
          new Response(blob, {
            headers: {
              'content-type': blob.type || contentTypeOf(file.name),
              'content-length': String(blob.size),
              [HASH_HEADER]: file.sha256,
            },
          }),
        );
        kept.push(file.name);
      }
    } catch (error) {
      // A clip half kept is no use: what was kept of it now goes (captions another language
      // still needs stay).
      const needed = new Set(
        CLIP_LOCALES.filter((other) => other !== locale && this.has(lesson, other)).flatMap(
          (other) => this.#entries(lesson, other).map((file) => file.name),
        ),
      );
      for (const name of kept) {
        if (!needed.has(name)) await cache.delete(keyOf(name)).catch(() => false);
      }
      if (error instanceof ClipError) {
        this.#set({ failed: { unit: lesson.unit, locale, why: 'device' } });
      } else {
        // The browser would not keep it: its storage is full or turned off.
        this.env.watch.notKept('clips');
        this.#set({ failed: { unit: lesson.unit, locale, why: 'space' } });
      }
      return false;
    }
    this.env.watch.kept('clips');
    return true;
  }

  #entries(lesson: Lesson, locale: ClipLocale): readonly ClipFile[] {
    return (this.env.entriesOf ?? clipEntries)(lesson, locale);
  }

  #bytes(lesson: Lesson, locale: ClipLocale): number {
    return this.#entries(lesson, locale).reduce((sum, file) => sum + file.bytes, 0);
  }

  /** The saved clips' cache; made only to save into, so reading or removing leaves none behind. */
  async #cache(make = false): Promise<ClipCache | undefined> {
    const caches = this.env.caches();
    if (!caches) return undefined;
    try {
      if (!make && !(await caches.has(LESSONS_CACHE))) return undefined;
      return await caches.open(LESSONS_CACHE);
    } catch {
      return undefined;
    }
  }

  #set(change: Partial<SavedView>): void {
    this.#view = { ...this.#view, ...change };
    for (const listener of [...this.#listeners]) listener();
  }
}

let shared: SavedLessons | null = null;

/** The page's one store of saved clips, in a browser. */
export function savedLessons(): SavedLessons {
  shared ??= new SavedLessons({
    caches: () => (typeof caches === 'undefined' ? undefined : caches),
    fetch: (url, init) => fetch(url, init),
    digest: sha256Hex,
    online: () => navigator.onLine,
    watch: keepWatch,
  });
  return shared;
}
