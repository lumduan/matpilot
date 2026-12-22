/**
 * Saving one build's files for use without the internet (ADR 0024): each file is copied from an
 * earlier build or downloaded, and its bytes are checked against its hash either way, so a copy
 * is never a mix of two builds and never keeps a file that was changed where it was saved
 * (ADR 0024 D11). The service worker (sw.ts) runs it on the browser's Cache Storage; the tests
 * run it on a Map.
 */
import { HASH_DIGITS, type OfflineFile, type OfflineList } from './files';
import type { StopReason } from './protocol';

/** A saved file, as it is on the shelf now. */
export interface SavedFile {
  /** The hash it was saved with: a note, not a check of its bytes. */
  readonly hash: string | null;
  bytes(): Promise<ArrayBuffer>;
}

/** One build's saved files. */
export interface Shelf {
  find(path: string): Promise<SavedFile | undefined>;
  put(path: string, hash: string, bytes: ArrayBuffer): Promise<void>;
}

/** The SHA-256 of some bytes, in hex. */
export type Digest = (bytes: ArrayBuffer) => Promise<string>;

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
  readonly digest: Digest;
  readonly onProgress?: (progress: SaveProgress) => void;
  /** How many files are downloaded at once. */
  readonly parallel?: number;
  /** Asked before each file: false pauses, and a later call goes on where this one stopped. */
  readonly keepGoing?: () => boolean;
}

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
 * The file saved for a path when its bytes are the list's, or null: not saved, changed since, or
 * the browser cannot read it. A file noted as another one's is not hashed at all.
 */
export async function readIntact(
  shelf: Shelf,
  path: string,
  hash: string,
  digest: Digest,
): Promise<ArrayBuffer | null> {
  try {
    const saved = await shelf.find(path);
    if (saved?.hash !== hash) return null;
    const bytes = await saved.bytes();
    return (await digest(bytes)).slice(0, HASH_DIGITS) === hash ? bytes : null;
  } catch {
    return null;
  }
}

/** Downloads a file and checks its bytes; throws {@link SaveStopped} when it is not the list's. */
export async function downloadChecked(
  path: string,
  hash: string,
  download: (path: string) => Promise<Response>,
  digest: Digest,
): Promise<ArrayBuffer> {
  const response = await downloadOnce(path, download);
  if (!response.ok) throw new SaveStopped(response.status === 404 ? 'changed' : 'network', path);
  const bytes = await response.arrayBuffer();
  if ((await digest(bytes)).slice(0, HASH_DIGITS) !== hash) {
    // The server has another build's file: the site changed while this one was being saved.
    throw new SaveStopped('changed', path);
  }
  return bytes;
}

/**
 * Saves every file of the list on the shelf. Files already there with the right bytes are kept,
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
    if (await readIntact(shelf, path, hash, options.digest)) return;
    for (const older of options.older) {
      const copy = await readIntact(older, path, hash, options.digest);
      if (copy) return shelf.put(path, hash, copy);
    }
    await shelf.put(
      path,
      hash,
      await downloadChecked(path, hash, options.download, options.digest),
    );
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
