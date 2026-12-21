/**
 * The offline copy's list of files (ADR 0024): every file of the static export with its hash and
 * size. scripts/offline-files.mjs writes it after `next build` as out/offline-files.json, and the
 * service worker (sw.ts) keeps exactly these files. This module imports nothing, so the build
 * script (plain Node.js, which strips the types) and the service worker's bundle both use it.
 */

/** Where the list is served. It is not in the list itself, and neither is the service worker. */
export const LIST_PATH = '/offline-files.json';
/** The service worker. Its scope is the whole site. */
export const WORKER_PATH = '/sw.js';

/** The headers file Cloudflare Pages reads and never serves (src/lib/hosting/headers.ts, ADR 0032). */
export const HEADERS_PATH = '/_headers';

/** How many hex digits of a file's SHA-256 the list keeps (128 bits). */
export const HASH_DIGITS = 32;

/** One file: its path from the site's root (leading slash), its hash, and its size in bytes. */
export type OfflineFile = readonly [path: string, hash: string, size: number];

export interface OfflineList {
  /**
   * The build: changes whenever any file does. The first 16 hex digits of the SHA-256 of
   * {@link listText}. The service worker carries the same value, so a new build is a new worker.
   */
  readonly version: string;
  /** When the build was made, as an ISO time. */
  readonly built: string;
  /** All the files' bytes. */
  readonly bytes: number;
  readonly files: readonly OfflineFile[];
}

/**
 * The Learn units' lesson clips (ADR 0030): the clips, their voices, captions and stills, which the
 * host serves with the site (scripts/lesson-clips.mjs puts them in `out/lessons/` before it is
 * uploaded) but which are not part of the offline copy (ADR 0032 D5). The service worker never
 * answers or keeps a request for them, so the browser fetches them itself, ranges and all.
 */
export const LESSONS_FOLDER = '/lessons/';

/** Whether a path (a URL's pathname, or a file's path from the site's root) is a lesson clip's. */
export const isLessonFile = (path: string): boolean => path.startsWith(LESSONS_FOLDER);

/** The offline copy's caches in Cache Storage: one per build, named by the build's version. */
export const COPY_CACHE_PREFIX = 'matpilot-files-';

/** The service worker's one setting, whether this device wants the copy, shared by every build. */
export const COPY_SETTINGS_CACHE = 'matpilot-offline';

/**
 * Whether a cache holds a build's offline copy: what the service worker deletes when the copy is
 * removed or a newer build has taken over, and what ADR 0024 D9's way back deletes (with
 * {@link COPY_SETTINGS_CACHE}). Never another of the site's caches: the lesson clips a person
 * chose to keep (`matpilot-lessons`, ADR 0030 D8) are the page's, which the worker neither fills
 * nor reads, and only their own Remove and Remove all delete them.
 */
export const isCopyCache = (name: string): boolean => name.startsWith(COPY_CACHE_PREFIX);

/**
 * Whether a file of the export belongs in the offline copy: all of them, except the list, the
 * service worker, the host's headers file, the lesson clips, source maps and hidden files.
 */
export function keepsOffline(path: string): boolean {
  if (path === LIST_PATH || path === WORKER_PATH || path === HEADERS_PATH) return false;
  if (isLessonFile(path)) return false;
  if (path.endsWith('.map')) return false;
  return !path.split('/').some((part) => part.startsWith('.'));
}

/** The text a list's version is the hash of: one line per file, in path order. */
export function listText(files: readonly OfflineFile[]): string {
  return [...files]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([path, hash, size]) => `${path} ${hash} ${size}\n`)
    .join('');
}

/**
 * The file that answers a request for this path, as the site's server finds it
 * (docker/nginx.conf: `try_files $uri $uri.html $uri/`, with index.html in a folder), or `null`.
 * The path is a URL's pathname: still percent-encoded, without its query.
 */
export function fileFor(pathname: string, paths: ReadonlySet<string>): string | null {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!path.startsWith('/') || path.split('/').includes('..')) return null;
  const folder = path.endsWith('/') ? path : `${path}/`;
  for (const candidate of [path, `${path}.html`, `${folder}index.html`]) {
    if (paths.has(candidate)) return candidate;
  }
  return null;
}

/** The page a browser shows for an address the site does not have. */
export const NOT_FOUND_PAGE = '/404.html';

/** Bytes as a person reads them: "37.5 MB", "640 KB". */
export function sizeText(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} bytes`;
}

/** Whether a value read from the network is a list this module can use. */
export function isOfflineList(value: unknown): value is OfflineList {
  if (typeof value !== 'object' || value === null) return false;
  const list = value as Partial<OfflineList>;
  return (
    typeof list.version === 'string' &&
    typeof list.built === 'string' &&
    typeof list.bytes === 'number' &&
    Array.isArray(list.files) &&
    list.files.every(
      (file: unknown) =>
        Array.isArray(file) &&
        file.length === 3 &&
        typeof file[0] === 'string' &&
        file[0].startsWith('/') &&
        typeof file[1] === 'string' &&
        typeof file[2] === 'number',
    )
  );
}
