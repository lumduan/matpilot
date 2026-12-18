/**
 * Lesson clips kept on this device, on request ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md)
 * D8 as changed by the maintainer's ask of 2026-12-18 15:38): "users should be able to download
 * clips to keep on the device for offline, or not download, as they like; and be able to clear
 * the clips to save space."
 *
 * A saved clip is its video and both languages' voices and captions (so the language can change
 * without the internet), each checked against its SHA-256 on the list (./clips.json), in a cache of
 * their own in Cache Storage, {@link LESSONS_CACHE}: never the offline copy's caches, which keep
 * only the build's listed files and are cleared with it (ADR 0024). The player reads a saved clip
 * from here and plays it from `blob:` addresses (./source.ts). Saving asks the browser to keep the
 * site's storage for good (../../storage/persist.ts, through the keep watch, ADR 0031), and a save
 * the browser would not keep (its storage full or turned off) is said by the one notice of work not
 * kept (../../storage/keep.ts).
 */
import { sha256Hex } from '../../offline/save';
import { keepWatch, type KeepWatch } from '../../storage/keep';
import { LESSONS, type ClipFile, type Lesson } from './lessons';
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

/** The saved clips' cache. Not `matpilot-files-…`, the offline copy's (src/lib/offline/sw.ts). */
export const LESSONS_CACHE = 'matpilot-lessons';

/** The header a saved file keeps its SHA-256 in. */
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
  /** `window.caches`, or undefined where the browser has none (an http:// address). */
  readonly caches: () => ClipCaches | undefined;
  /** Whether the browser says it is online. */
  readonly online: () => boolean;
  /** The one notice of work not kept, which also asks to keep the storage for good. */
  readonly watch: Pick<KeepWatch, 'kept' | 'notKept'>;
  /** A clip's files on the list (the tests give their own). */
  readonly entriesOf?: (lesson: Lesson) => readonly ClipFile[];
}

/** What saving is doing: one clip, or all of them one after another. */
export interface Saving {
  /** The unit whose clip is being saved now. */
  readonly unit: string;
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
  /** The units whose clips are saved. */
  readonly units: ReadonlySet<string>;
  /** Their bytes. */
  readonly bytes: number;
  readonly saving: Saving | null;
  /** The last save that failed, and why: 'space' when the browser would not keep it. */
  readonly failed: { readonly unit: string; readonly why: ClipFailure | 'space' } | null;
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
  #stop: AbortController | null = null;

  constructor(
    private readonly env: SavedEnv,
    private readonly lessons: readonly Lesson[] = LESSONS,
  ) {
    this.#view = {
      ready: false,
      possible: env.caches() !== undefined,
      units: new Set(),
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

  /** Reads which clips are saved: a clip counts only with every one of its files. */
  async refresh(): Promise<void> {
    const cache = await this.#cache();
    if (!cache) return this.#set({ ready: true, units: new Set(), bytes: 0 });
    let names: Set<string>;
    try {
      names = new Set((await cache.keys()).map((request) => nameOf(request.url)));
    } catch {
      names = new Set();
    }
    const units = new Set(
      this.lessons
        .filter((lesson) => this.#entries(lesson).every((file) => names.has(file.name)))
        .map((lesson) => lesson.unit),
    );
    const bytes = this.lessons
      .filter((lesson) => units.has(lesson.unit))
      .reduce((sum, lesson) => sum + this.#bytes(lesson), 0);
    this.#set({ ready: true, units, bytes });
  }

  /** A saved clip's files, checked against the list, or null when it is not (wholly) saved. */
  async files(lesson: Lesson): Promise<ClipBlobs | null> {
    const cache = await this.#cache();
    if (!cache) return null;
    const blobs = new Map<string, Blob>();
    for (const file of this.#entries(lesson)) {
      const saved = await cache.match(keyOf(file.name));
      if (!saved || saved.headers.get(HASH_HEADER) !== file.sha256) return null;
      // Read into the page's memory: WebKit is known to refuse media from blobs backed by a
      // file, as one read from Cache Storage can be (2026-12-18 17:52).
      const bytes = await saved.arrayBuffer();
      if (bytes.byteLength !== file.bytes) return null;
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
   * Saves a clip: its files from `blobs` when the player already has them (a clip fetched whole),
   * else fetched and checked. True when it is saved.
   */
  async save(lesson: Lesson, blobs: ClipBlobs | null = null): Promise<boolean> {
    if (this.#view.saving) return false;
    this.#stop = new AbortController();
    const ok = await this.#saveOne(lesson, blobs, 1, 1, this.#stop.signal);
    this.#stop = null;
    this.#set({ saving: null });
    await this.refresh();
    return ok;
  }

  /** Saves every clip not saved yet, one after another, until one fails or stop() is pressed. */
  async saveAll(): Promise<void> {
    if (this.#view.saving) return;
    const todo = this.lessons.filter((lesson) => !this.#view.units.has(lesson.unit));
    this.#stop = new AbortController();
    const signal = this.#stop.signal;
    for (const [index, lesson] of todo.entries()) {
      if (signal.aborted) break;
      if (!(await this.#saveOne(lesson, null, index + 1, todo.length, signal))) break;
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

  /** The bytes of the clips not saved yet: what "Save all" takes. */
  bytesToSave(): number {
    return this.lessons
      .filter((lesson) => !this.#view.units.has(lesson.unit))
      .reduce((sum, lesson) => sum + this.#bytes(lesson), 0);
  }

  /** Removes one clip's files from this device. */
  async remove(lesson: Lesson): Promise<void> {
    const cache = await this.#cache();
    if (cache) {
      for (const file of this.#entries(lesson))
        await cache.delete(keyOf(file.name)).catch(() => false);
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
    blobs: ClipBlobs | null,
    clip: number,
    clips: number,
    signal: AbortSignal,
  ): Promise<boolean> {
    const cache = await this.#cache(true);
    if (!cache) return false;
    const progress = (done: number, total: number) =>
      this.#set({ saving: { unit: lesson.unit, done, total, clip, clips }, failed: null });
    let files: ClipBlobs;
    try {
      files =
        blobs && this.#entries(lesson).every((file) => blobs.has(file.name))
          ? blobs
          : await fetchClip(this.#entries(lesson), this.env, progress, signal);
    } catch (error) {
      if (signal.aborted) return false;
      this.#set({ failed: { unit: lesson.unit, why: failureOf(error, this.env.online()) } });
      return false;
    }
    // Stopped while it was fetched: nothing of it is kept.
    if (signal.aborted) return false;
    try {
      for (const file of this.#entries(lesson)) {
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
      }
    } catch (error) {
      // A clip half kept is no use: what was kept of it goes.
      for (const file of this.#entries(lesson))
        await cache.delete(keyOf(file.name)).catch(() => false);
      if (error instanceof ClipError) {
        this.#set({ failed: { unit: lesson.unit, why: 'device' } });
      } else {
        // The browser would not keep it: its storage is full or turned off.
        this.env.watch.notKept('clips');
        this.#set({ failed: { unit: lesson.unit, why: 'space' } });
      }
      return false;
    }
    this.env.watch.kept('clips');
    return true;
  }

  #entries(lesson: Lesson): readonly ClipFile[] {
    return (this.env.entriesOf ?? clipEntries)(lesson);
  }

  #bytes(lesson: Lesson): number {
    return this.#entries(lesson).reduce((sum, file) => sum + file.bytes, 0);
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
