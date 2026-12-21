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
 * - A new build saves its own copy while the old one keeps working (copying the files that did
 *   not change), then waits: the page offers "Reload" and never reloads by itself.
 * - It never answers or keeps a request to another origin (GitHub, the AI helper's providers):
 *   those go to the network untouched, and neither are the Learn units' lesson clips (ADR 0030),
 *   which are not part of the copy. No push, no background sync, nothing sent anywhere.
 */
import {
  COPY_CACHE_PREFIX,
  COPY_SETTINGS_CACHE,
  fileFor,
  isCopyCache,
  isLessonFile,
  isOfflineList,
  LIST_PATH,
  NOT_FOUND_PAGE,
  WORKER_PATH,
  type OfflineList,
} from './files';
import { isToWorker, type WorkerStatus } from './protocol';
import {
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
/** Whether requests are answered from the copy; null until read since the worker started. */
let serving: boolean | null = null;
let savedPaths: Promise<ReadonlySet<string>> | null = null;
let saving: Promise<'done' | 'paused'> | null = null;
let wantedNow = false;
let lastProgress = 0;

/** A cache key for a file's path: its URL on this site, '?' and '#' kept as part of the path. */
function keyOf(path: string): string {
  const url = new URL(scope.location.origin);
  url.pathname = path;
  return url.href;
}

async function shelfOf(name: string): Promise<Shelf> {
  const cache = await caches.open(name);
  return {
    hashOf: async (path) => (await cache.match(keyOf(path)))?.headers.get(HASH_HEADER) ?? undefined,
    get: async (path) => (await cache.match(keyOf(path))) ?? undefined,
    put: async (path, hash, response) => {
      const headers = new Headers(response.headers);
      headers.set(HASH_HEADER, hash);
      await cache.put(keyOf(path), new Response(response.body, { status: 200, headers }));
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

async function isServing(): Promise<boolean> {
  serving ??= (await readWanted()) && (await isDone());
  return serving;
}

/** The paths of the saved build, read once from its saved list. */
function paths(): Promise<ReadonlySet<string>> {
  savedPaths ??= (async () => {
    const saved = await (await caches.open(FILES)).match(keyOf(LIST_PATH));
    const list: unknown = saved ? await saved.json() : null;
    return new Set(isOfflineList(list) ? list.files.map(([path]) => path) : []);
  })();
  return savedPaths;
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
  if (list.version !== VERSION) throw new SaveStopped('changed', LIST_PATH);
  return list;
}

/** Saves this build's files, from where an earlier call stopped, for at most BUDGET_MS. */
function save(): Promise<'done' | 'paused'> {
  saving ??= (async () => {
    const deadline = Date.now() + BUDGET_MS;
    try {
      const list = await fetchList();
      status = { ...status, state: 'saving', built: list.built, error: null };
      void broadcast();
      const shelf = await shelfOf(FILES);
      const older = await Promise.all(
        (await caches.keys())
          .filter((name) => isCopyCache(name) && name !== FILES)
          .map((name) => shelfOf(name)),
      );
      const result = await saveFiles({
        list,
        shelf,
        older,
        // A host may send a page's own file to its address without .html: Cloudflare Pages
        // answers /learn.html with a 308 to /learn (ADR 0032, seen 2026-12-15). Such a redirect is
        // followed, but only within this site: mode 'same-origin' fails the fetch on any other.
        // The bytes are checked against the list's hash and kept as a fresh response, so a page
        // served from the copy is never a redirected one.
        download: (path) =>
          fetch(keyOf(path), {
            cache: 'no-cache',
            credentials: 'same-origin',
            mode: 'same-origin',
            redirect: 'follow',
          }),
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
        savedPaths = null;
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
      void broadcast();
    }
  })();
  return saving;
}

/** The status, read from storage when nothing is being saved. */
async function refreshStatus(): Promise<WorkerStatus> {
  if (saving !== null || status.state === 'stopped') return status;
  if (!(await readWanted())) {
    status = { ...status, state: 'off', filesDone: 0, bytesDone: 0, error: null };
  } else if (await isDone()) {
    const saved = await (await caches.open(FILES)).match(keyOf(LIST_PATH));
    const list: unknown = saved ? await saved.json() : null;
    status = {
      ...status,
      state: 'ready',
      built: isOfflineList(list) ? list.built : status.built,
      filesDone: status.filesTotal,
      bytesDone: status.bytesTotal,
      error: null,
    };
  } else {
    status = { ...status, state: 'paused', error: null };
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
  savedPaths = null;
  await saving?.catch(() => undefined);
  for (const name of await caches.keys()) if (isCopyCache(name)) await caches.delete(name);
  status = { ...status, state: 'off', filesDone: 0, bytesDone: 0, error: null };
  await broadcast();
}

/** A request answered from the copy, or from the network when the copy does not have it. */
async function answer(request: Request, url: URL): Promise<Response> {
  if (!(await isServing())) return fetch(request);
  const cache = await caches.open(FILES);
  const path = fileFor(url.pathname, await paths());
  if (path !== null) {
    const saved = await cache.match(keyOf(path));
    if (saved) return saved;
    return fetch(request);
  }
  if (request.mode !== 'navigate') return fetch(request);
  try {
    return await fetch(request);
  } catch (error) {
    const page = await cache.match(keyOf(NOT_FOUND_PAGE));
    if (!page) throw error;
    return new Response(page.body, { status: 404, statusText: 'Not Found', headers: page.headers });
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
  event.respondWith(answer(request, url));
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

void isServing();
