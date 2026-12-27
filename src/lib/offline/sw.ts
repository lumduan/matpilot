/**
 * MatPilot's service worker (ADR 0024). scripts/offline-files.mjs bundles this file into
 * out/sw.js after `next build`, with the build's version, size and number of files put in for
 * the `__MATPILOT_OFFLINE_*__` names, so every build is a new worker.
 *
 * What it does, and all it does:
 * - Nothing, until someone on this device asks for the offline copy (or opens MatPilot as an
 *   installed app, which asks for it). Until then every request goes to the network as before.
 * - With the copy asked for, it saves every file of the build (offline-files.json) in Cache
 *   Storage, each checked against its hash, and once all are saved it answers this site's own
 *   GET requests from them, as the server would (files.ts, fileFor).
 * - It trusts nothing it reads back from Cache Storage, which any script of this site can write
 *   to (ADR 0024 D11): the saved list must hash to this worker's own version, a file's bytes to
 *   the list's hash, each time it is answered with, and its headers are the build's own, never
 *   the saved ones. A file that fails is fetched from the network, as if it were not saved, and
 *   saved again; with a list that fails, every request goes to the network.
 * - A new build saves its own copy while the old one keeps working (copying the files that did
 *   not change, checked again), then waits: the page offers "Reload" and never reloads by itself.
 * - It never answers or keeps a request to another origin (GitHub, the AI helper's providers):
 *   those go to the network untouched, and neither are the Learn units' lesson clips (ADR 0030),
 *   which are not part of the copy. No push, no background sync, nothing sent anywhere.
 */
import {
  contentTypeOf,
  COPY_CACHE_PREFIX,
  COPY_SETTINGS_CACHE,
  fileFor,
  isCopyCache,
  isLessonFile,
  isOfflineList,
  LIST_PATH,
  listText,
  NOT_FOUND_PAGE,
  VERSION_DIGITS,
  WORKER_PATH,
  type OfflineHeader,
  type OfflineList,
} from './files';
import { isToWorker, type WorkerStatus } from './protocol';
import {
  downloadChecked,
  readIntact,
  saveFiles,
  SaveStopped,
  sha256Hex,
  stopReason,
  type SaveProgress,
  type Shelf,
} from './save';

declare const __MATPILOT_OFFLINE_VERSION__: string;
declare const __MATPILOT_OFFLINE_BYTES__: number;
declare const __MATPILOT_OFFLINE_FILES__: number;

interface ExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface MessageEventFromPage extends ExtendableEvent {
  readonly data: unknown;
  readonly source: { postMessage(message: unknown): void } | null;
}
interface WorkerScope {
  readonly location: Location;
  skipWaiting(): Promise<void>;
  readonly clients: {
    claim(): Promise<void>;
    matchAll(options: {
      includeUncontrolled: boolean;
      type: 'window';
    }): Promise<readonly { postMessage(message: unknown): void }[]>;
  };
  addEventListener(type: 'install' | 'activate', listener: (event: ExtendableEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void;
  addEventListener(type: 'message', listener: (event: MessageEventFromPage) => void): void;
}

const scope = self as unknown as WorkerScope;

const VERSION = __MATPILOT_OFFLINE_VERSION__;
/** One cache per build; the name ends with the build's version. */
const FILES = `${COPY_CACHE_PREFIX}${VERSION}`;
/** Whether this device wants the copy: one entry, shared by every build. */
const SETTINGS = COPY_SETTINGS_CACHE;
const WANTED = '/wanted';
/** In a build's cache once every file is saved. Never a file's path: those never start "/.". */
const DONE = '/.done';
const HASH_HEADER = 'x-matpilot-hash';
/** One message's saving stops after this and goes on with the next (browsers end long events). */
const BUDGET_MS = 4 * 60_000;
/** Progress is sent to the pages at most this often. */
const PROGRESS_MS = 250;

let status: WorkerStatus = {
  type: 'status',
  version: VERSION,
  state: 'off',
  filesDone: 0,
  filesTotal: __MATPILOT_OFFLINE_FILES__,
  bytesDone: 0,
  bytesTotal: __MATPILOT_OFFLINE_BYTES__,
  built: null,
  error: null,
};
/** This build's finished copy: its list, and each file's hash by its path. */
interface Copy {
  readonly list: OfflineList;
  readonly hashes: ReadonlyMap<string, string>;
}

/** Whether requests are answered from the copy; null until read since the worker started. */
let serving: boolean | null = null;
/** The copy requests are answered from, read and checked once since the worker started. */
let copy: Promise<Copy | null> | null = null;
/** The files this worker has already tried to save again (once each, until it is restarted). */
const mended = new Set<string>();
let saving: Promise<'done' | 'paused'> | null = null;
let wantedNow = false;
let lastProgress = 0;

/** A cache key for a file's path: its URL on this site, '?' and '#' kept as part of the path. */
function keyOf(path: string): string {
  const url = new URL(scope.location.origin);
  url.pathname = path;
  return url.href;
}

/** The headers a file is saved and answered with: its type, and the build's security headers. */
function headersFor(path: string, headers: readonly OfflineHeader[]): Headers {
  const all = new Headers();
  for (const [name, value] of headers) all.set(name, value);
  all.set('content-type', contentTypeOf(path));
  return all;
}

/**
 * A build's cache as a shelf. The headers are saved with each file only for a worker of before
 * D11, should the site ever go back to one: it answers with what was saved. This one does not.
 */
async function shelfOf(name: string, headers: readonly OfflineHeader[] = []): Promise<Shelf> {
  const cache = await caches.open(name);
  return {
    find: async (path) => {
      const saved = await cache.match(keyOf(path));
      return saved && { hash: saved.headers.get(HASH_HEADER), bytes: () => saved.arrayBuffer() };
    },
    put: async (path, hash, bytes) => {
      const kept = headersFor(path, headers);
      kept.set(HASH_HEADER, hash);
      await cache.put(keyOf(path), new Response(bytes, { status: 200, headers: kept }));
    },
  };
}

async function readWanted(): Promise<boolean> {
  const entry = await (await caches.open(SETTINGS)).match(keyOf(WANTED));
  wantedNow = entry !== undefined && (await entry.text()) === 'yes';
  return wantedNow;
}

async function writeWanted(wanted: boolean): Promise<void> {
  wantedNow = wanted;
  await (await caches.open(SETTINGS)).put(keyOf(WANTED), new Response(wanted ? 'yes' : 'no'));
}

async function isDone(): Promise<boolean> {
  return (await (await caches.open(FILES)).match(keyOf(DONE))) !== undefined;
}

/** Whether a list is this worker's own build's: it hashes to the version put into this file. */
async function isOwnList(list: unknown): Promise<OfflineList | null> {
  if (!isOfflineList(list) || list.version !== VERSION) return null;
  const digest = await sha256Hex(new TextEncoder().encode(listText(list)).buffer);
  return digest.slice(0, VERSION_DIGITS) === VERSION ? list : null;
}

/** This build's saved list, or null when there is none or it was changed. */
async function savedList(): Promise<OfflineList | null> {
  const saved = await (await caches.open(FILES)).match(keyOf(LIST_PATH));
  return isOwnList(saved ? await saved.json().catch(() => null) : null);
}

/** The finished copy to answer from, or null: not wanted, not finished, or its list not intact. */
function readCopy(): Promise<Copy | null> {
  if (copy !== null) return copy;
  const reading = (async () => {
    const list = (await readWanted()) && (await isDone()) ? await savedList() : null;
    return list && { list, hashes: new Map(list.files.map(([path, hash]) => [path, hash])) };
  })();
  copy = reading;
  // Unless the copy was finished or removed meanwhile, which says itself whether it is served.
  reading.then(
    (found) => {
      if (copy === reading) serving = found !== null;
    },
    () => {
      // Storage that could not be read is tried again with the next request.
      if (copy === reading) copy = null;
    },
  );
  return reading;
}

async function broadcast(): Promise<void> {
  const pages = await scope.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const page of pages) page.postMessage(status);
}

function progress(done: SaveProgress): void {
  status = { ...status, ...done };
  const now = Date.now();
  if (now - lastProgress >= PROGRESS_MS || done.filesDone === done.filesTotal) {
    lastProgress = now;
    void broadcast();
  }
}

/** This build's list, fresh from the server. A list of another build means the site changed. */
async function fetchList(): Promise<OfflineList> {
  const response = await fetch(keyOf(LIST_PATH), { cache: 'no-store', redirect: 'error' });
  const list: unknown = response.ok ? await response.json() : null;
  if (!isOfflineList(list)) throw new SaveStopped('network', LIST_PATH);
  const own = await isOwnList(list);
  if (own === null) throw new SaveStopped('changed', LIST_PATH);
  return own;
}

/**
 * Downloads a file of the site, asking the server again. A host may send a page's own file to its
 * address without .html: Cloudflare Pages answers /learn.html with a 308 to /learn (ADR 0032,
 * seen 2026-12-15). Such a redirect is followed, but only within this site: mode 'same-origin'
 * fails the fetch on any other. The bytes are checked against the list's hash and kept as a fresh
 * response, so a page served from the copy is never a redirected one.
 */
const download = (path: string): Promise<Response> =>
  fetch(keyOf(path), {
    cache: 'no-cache',
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'follow',
  });

/** Saves this build's files, from where an earlier call stopped, for at most BUDGET_MS. */
function save(): Promise<'done' | 'paused'> {
  saving ??= (async () => {
    const deadline = Date.now() + BUDGET_MS;
    try {
      const list = await fetchList();
      status = { ...status, state: 'saving', built: list.built, error: null };
      void broadcast();
      const shelf = await shelfOf(FILES, list.headers);
      const older = await Promise.all(
        (await caches.keys())
          .filter((name) => isCopyCache(name) && name !== FILES)
          .map((name) => shelfOf(name)),
      );
      const result = await saveFiles({
        list,
        shelf,
        older,
        download,
        digest: sha256Hex,
        onProgress: progress,
        keepGoing: () => wantedNow && Date.now() < deadline,
      });
      if (!wantedNow) return 'paused';
      if (result === 'done') {
        const cache = await caches.open(FILES);
        await cache.put(
          keyOf(LIST_PATH),
          new Response(JSON.stringify(list), { headers: { 'content-type': 'application/json' } }),
        );
        await cache.put(keyOf(DONE), new Response(VERSION));
        copy = null;
        mended.clear();
        serving = true;
        status = { ...status, state: 'ready', error: null };
      } else {
        status = { ...status, state: 'paused', error: null };
      }
      return result;
    } catch (error) {
      status = { ...status, state: 'stopped', error: stopReason(error) };
      throw error;
    } finally {
      saving = null;
      // Waited for: Firefox drops what is sent once the event is over, and the page then stayed at
      // "3,520 of 3,520 files" and never said that the copy is ready (seen 2026-12-27, Firefox 159).
      await broadcast().catch(() => undefined);
    }
  })();
  return saving;
}

/** The status, read from storage when nothing is being saved. */
async function refreshStatus(): Promise<WorkerStatus> {
  if (saving !== null || status.state === 'stopped') return status;
  if (!(await readWanted())) {
    status = { ...status, state: 'off', filesDone: 0, bytesDone: 0, error: null };
  } else {
    const list = (await isDone()) ? await savedList() : null;
    // A finished copy whose list is not intact is one still to be saved: the page then asks for
    // the rest ('keep'), which keeps every file that is intact and downloads the others.
    status = list
      ? {
          ...status,
          state: 'ready',
          built: list.built,
          filesDone: status.filesTotal,
          bytesDone: status.bytesTotal,
          error: null,
        }
      : { ...status, state: 'paused', error: null };
  }
  return status;
}

async function keep(): Promise<void> {
  await writeWanted(true);
  await save().catch(() => undefined);
}

async function remove(): Promise<void> {
  await writeWanted(false);
  serving = false;
  copy = null;
  await saving?.catch(() => undefined);
  for (const name of await caches.keys()) if (isCopyCache(name)) await caches.delete(name);
  status = { ...status, state: 'off', filesDone: 0, bytesDone: 0, error: null };
  await broadcast();
}

/**
 * A file's answer from the copy, or null when it is not there with its own bytes: then the network
 * answers, as for a file that was never saved, and the file is saved again beside it.
 */
async function savedAnswer(
  event: ExtendableEvent,
  { list, hashes }: Copy,
  path: string,
  init: ResponseInit = { status: 200 },
): Promise<Response | null> {
  const hash = hashes.get(path);
  if (hash === undefined) return null;
  const shelf = await shelfOf(FILES, list.headers);
  const bytes = await readIntact(shelf, path, hash, sha256Hex);
  if (bytes) return new Response(bytes, { ...init, headers: headersFor(path, list.headers) });
  if (!mended.has(path)) {
    mended.add(path);
    const mend = downloadChecked(path, hash, download, sha256Hex).then((fresh) =>
      shelf.put(path, hash, fresh),
    );
    // No internet, or the site has a newer build, whose copy will replace this one.
    event.waitUntil(mend.catch(() => undefined));
  }
  return null;
}

/** A request answered from the copy, or from the network when the copy does not have it. */
async function answer(event: FetchEvent, url: URL): Promise<Response> {
  const { request } = event;
  // Whatever goes wrong with the copy, the request still goes to the network, as with no copy.
  const saved = await readCopy().catch(() => null);
  if (saved === null) return fetch(request);
  const path = fileFor(url.pathname, saved.hashes);
  if (path !== null) {
    return (await savedAnswer(event, saved, path).catch(() => null)) ?? fetch(request);
  }
  if (request.mode !== 'navigate') return fetch(request);
  try {
    return await fetch(request);
  } catch (error) {
    const init = { status: 404, statusText: 'Not Found' };
    const page = await savedAnswer(event, saved, NOT_FOUND_PAGE, init).catch(() => null);
    if (!page) throw error;
    return page;
  }
}

scope.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // A device that never asked for the copy takes each new build at once, as before.
      if (!(await readWanted())) return scope.skipWaiting();
      // One that did: the new build saves its copy now, while the old one keeps working.
      if ((await save()) !== 'done') throw new Error('The offline copy is not finished yet.');
    })(),
  );
});

scope.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (isCopyCache(name) && name !== FILES) await caches.delete(name);
      }
      await scope.clients.claim();
    })(),
  );
});

scope.addEventListener('fetch', (event) => {
  const { request } = event;
  if (serving === false || request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.location.origin) return;
  if (url.pathname === WORKER_PATH || url.pathname === LIST_PATH) return;
  // The lesson clips (ADR 0030) are not in the copy: the browser fetches them itself, as it would
  // with no worker, so a video's range requests and its seeking work as the host answers them.
  if (isLessonFile(url.pathname)) return;
  event.respondWith(answer(event, url));
});

scope.addEventListener('message', (event) => {
  const message = event.data;
  if (!isToWorker(message)) return;
  switch (message.type) {
    case 'status':
      event.waitUntil(refreshStatus().then((now) => event.source?.postMessage(now)));
      break;
    case 'keep':
      event.waitUntil(keep());
      break;
    case 'remove':
      event.waitUntil(remove());
      break;
    case 'take-over':
      event.waitUntil(scope.skipWaiting());
      break;
  }
});

void readCopy().catch(() => null);
