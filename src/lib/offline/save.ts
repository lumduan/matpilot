/**
 * Saving one build's files for use without the internet (ADR 0024): each file is copied from an
 * earlier build when its hash is the same, or downloaded and checked against its hash, so a copy
 * is never a mix of two builds. The service worker (sw.ts) runs it on the browser's Cache
 * Storage; the tests run it on a Map.
 */
import { HASH_DIGITS, type OfflineFile, type OfflineList } from './files';
import type { StopReason } from './protocol';

/** One build's saved files. */
export interface Shelf {
  /** The hash a path's file was saved with, if it is saved. */
  hashOf(path: string): Promise<string | undefined>;
  /** The saved response for a path. */
  get(path: string): Promise<Response | undefined>;
  put(path: string, hash: string, response: Response): Promise<void>;
}

export interface SaveProgress {
  readonly filesDone: number;
  readonly filesTotal: number;
  readonly bytesDone: number;
  readonly bytesTotal: number;
}

/** Saving stopped: no internet, the site changed under it, or no space. */
export class SaveStopped extends Error {
  constructor(
    readonly reason: StopReason,
    readonly path: string,
  ) {
    super(`Saving ${path} for offline use stopped: ${reason}`);
    this.name = 'SaveStopped';
  }
}

export interface SaveOptions {
  readonly list: OfflineList;
  readonly shelf: Shelf;
  /** Earlier builds' shelves: a file with the same hash is copied from one of them. */
  readonly older: readonly Shelf[];
  /** Downloads a file, asking the server again rather than trusting the browser's cache. */
  readonly download: (path: string) => Promise<Response>;
  /** The SHA-256 of some bytes, in hex. */
  readonly digest: (bytes: ArrayBuffer) => Promise<string>;
  readonly onProgress?: (progress: SaveProgress) => void;
  /** How many files are downloaded at once. */
  readonly parallel?: number;
  /** Asked before each file: false pauses, and a later call goes on where this one stopped. */
  readonly keepGoing?: () => boolean;
}

/**
 * The response headers kept with a saved file: its type and the security headers the site sends
 * (docker/security-headers.conf), so a page opened without the internet keeps the same policy.
 * Not the length or encoding: the body is saved decoded.
 */
export const KEPT_HEADERS = [
  'content-type',
  'content-security-policy',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
] as const;

/** Tries for a file whose download fails before the server answers. */
const TRIES = 3;

/** Why an error stopped saving. */
export function stopReason(error: unknown): StopReason {
  if (error instanceof SaveStopped) return error.reason;
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'QuotaExceededError') return 'space';
  if (error instanceof TypeError) return 'network';
  return 'other';
}

/**
 * Saves every file of the list on the shelf. Files already there with the right hash are kept,
 * so it goes on where an earlier call stopped. Returns 'done', or 'paused' when `keepGoing`
 * said to stop; throws {@link SaveStopped} when a file cannot be saved.
 */
export async function saveFiles(options: SaveOptions): Promise<'done' | 'paused'> {
  const { list, shelf } = options;
  const keepGoing = options.keepGoing ?? (() => true);
  const queue: OfflineFile[] = [...list.files];
  let filesDone = 0;
  let bytesDone = 0;
  let paused = false;
  let failure: SaveStopped | null = null;
  const report = () =>
    options.onProgress?.({
      filesDone,
      filesTotal: list.files.length,
      bytesDone,
      bytesTotal: list.bytes,
    });

  const saveOne = async ([path, hash]: OfflineFile) => {
    if ((await shelf.hashOf(path)) === hash) return;
    for (const older of options.older) {
      if ((await older.hashOf(path)) !== hash) continue;
      const copy = await older.get(path);
      if (copy) return shelf.put(path, hash, copy);
    }
    const response = await downloadOnce(path, options.download);
    if (!response.ok) throw new SaveStopped(response.status === 404 ? 'changed' : 'network', path);
    const bytes = await response.arrayBuffer();
    if ((await options.digest(bytes)).slice(0, HASH_DIGITS) !== hash) {
      // The server has another build's file: the site changed while this one was being saved.
      throw new SaveStopped('changed', path);
    }
    const headers = new Headers();
    for (const name of KEPT_HEADERS) {
      const value = response.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    await shelf.put(path, hash, new Response(bytes, { status: 200, headers }));
  };

  const worker = async () => {
    while (failure === null && !paused && queue.length > 0) {
      if (!keepGoing()) {
        paused = true;
        return;
      }
      const file = queue.shift();
      if (file === undefined) return;
      try {
        await saveOne(file);
      } catch (error) {
        failure ??=
          error instanceof SaveStopped ? error : new SaveStopped(stopReason(error), file[0]);
        return;
      }
      filesDone += 1;
      bytesDone += file[2];
      report();
    }
  };

  report();
  await Promise.all(Array.from({ length: Math.max(1, options.parallel ?? 6) }, worker));
  if (failure !== null) throw failure;
  return paused ? 'paused' : 'done';
}

async function downloadOnce(
  path: string,
  download: (path: string) => Promise<Response>,
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await download(path);
    } catch (error) {
      if (attempt >= TRIES) throw new SaveStopped(stopReason(error), path);
    }
  }
}

/** A SHA-256 in hex, from the browser's Web Crypto. */
export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
