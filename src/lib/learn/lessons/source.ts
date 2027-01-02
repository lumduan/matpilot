/**
 * Where a lesson clip plays from ([ADR 0030](../../../../docs/adr/0030-lesson-videos.md) D10 and
 * D11, 2026-12-18), chosen as its player opens:
 *
 * - **saved**: the copy kept on this device (./saved.ts), read from Cache Storage and played from
 *   `blob:` addresses, with or without the internet;
 * - **stream**: the host's own addresses, which the browser asks for in parts (range requests)
 *   as it plays and jumps: matpilot.org, through Cloudflare's zone;
 * - **whole**: where the host answers no range requests (Cloudflare Pages' own `*.pages.dev`
 *   addresses: the dev site and every preview), the clip's files are fetched whole, checked
 *   against their SHA-256 on the list (./clips.json), and played from `blob:` addresses. Without
 *   this, Safari on an iPhone plays no picture at all there (the maintainer, 2026-12-18 15:38), and
 *   Chrome cannot jump in the clip.
 *
 * Whether the host answers ranges is asked once per origin and remembered for the session: a
 * request for the clip's first two bytes, answered 206 or not.
 *
 * Since 2026-12-18 ~19:00 (D5) a clip is one file per language, its voice in it, so the source is
 * found for the language shown; a change of language finds the other language's file.
 */
import { LESSONS_FOLDER } from '../../offline/files';
import { servedNearby } from '../../compat/address';
import {
  CLIP_LIST,
  CLIP_LOCALES,
  hasClips,
  lessonFiles,
  type CaptionLocale,
  type ClipFile,
  type ClipLocale,
  type Lesson,
} from './lessons';

/** Where a clip plays from. */
export type ClipSource = 'saved' | 'stream' | 'whole';

/**
 * Why a clip could not be had: no internet, not among the files of this copy of MatPilot (a school's
 * copy without the clips, ADR 0057), or something else (a damaged file, the browser).
 */
export type ClipFailure = 'offline' | 'absent' | 'device';

/**
 * Why a clip in a language cannot play: a {@link ClipFailure}, or 'notSaved': without the internet,
 * it is saved on this device in another language only.
 */
export type SourceFailure = ClipFailure | 'notSaved';

/** A clip's files, by their names on the release, as the player and the saved copy hold them. */
export type ClipBlobs = ReadonlyMap<string, Blob>;

/** The source, from what is known: a saved copy wins; then the host's ranges decide. */
export function chooseSource({ saved, ranges }: { saved: boolean; ranges: boolean }): ClipSource {
  if (saved) return 'saved';
  return ranges ? 'stream' : 'whole';
}

/** A clip's file could not be had, and why. */
export class ClipError extends Error {
  constructor(
    readonly failure: ClipFailure,
    message: string,
  ) {
    super(message);
    this.name = 'ClipError';
  }
}

/**
 * Why something went wrong, as the player says it: "needs the internet" only when the browser is
 * offline or a fetch failed as a network error (a `TypeError`); anything else is the device's. A
 * file that is not there is the copy's doing only where a copy is (`nearby`): at the site's own
 * address it is a fault, and "It is on matpilot.org" would send a reader where they are.
 */
export function failureOf(
  error: unknown,
  online: boolean,
  nearby: boolean = servedNearby(),
): ClipFailure {
  if (!online) return 'offline';
  if (error instanceof ClipError) {
    return error.failure === 'absent' && !nearby ? 'device' : error.failure;
  }
  if (error instanceof TypeError) return 'offline';
  return 'device';
}

/**
 * The files a clip plays in a language: that language's clip, its voice in it, and both
 * languages' captions (not its still), so the captions can change language too. A clip with its
 * captions in the picture has none.
 */
export function clipFileNames(lesson: Lesson, locale: ClipLocale): string[] {
  const files = lessonFiles(lesson);
  const captions = lesson.captionsInPicture ? [] : CLIP_LOCALES.map((l) => files.captions[l]);
  return [files.video[locale], ...captions].map((path) => path.slice(LESSONS_FOLDER.length)).sort();
}

/** The list's entries for a clip's files in a language. */
export function clipEntries(lesson: Lesson, locale: ClipLocale): ClipFile[] {
  const names = new Set(clipFileNames(lesson, locale));
  return CLIP_LIST.files.filter((file) => names.has(file.name));
}

/** How many bytes a clip's files in a language come to: what saving it takes. */
export function clipBytes(lesson: Lesson, locale: ClipLocale): number {
  return clipBytesOf(lesson, [locale]);
}

/** How many bytes a clip's files in these languages come to, the shared captions counted once. */
export function clipBytesOf(lesson: Lesson, locales: readonly ClipLocale[]): number {
  const names = new Set(locales.flatMap((locale) => clipFileNames(lesson, locale)));
  return CLIP_LIST.files
    .filter((file) => names.has(file.name))
    .reduce((sum, file) => sum + file.bytes, 0);
}

/** The name, on the release, of a clip's file in a language. */
export function clipVideoName(lesson: Lesson, locale: ClipLocale): string {
  return lessonFiles(lesson).video[locale].slice(LESSONS_FOLDER.length);
}

/** Whether the browser can move a media element to this moment (its host answers ranges). */
export function canMoveTo(
  media: {
    readonly seekable?: {
      readonly length: number;
      start(i: number): number;
      end(i: number): number;
    };
  },
  seconds: number,
): boolean {
  const ranges = media.seekable;
  if (!ranges) return true;
  for (let index = 0; index < ranges.length; index++) {
    if (seconds >= ranges.start(index) - 0.01 && seconds <= ranges.end(index) + 0.01) return true;
  }
  return false;
}

/** What fetching and checking need, so the tests can give fakes. */
export interface FetchEnv {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /**
   * SHA-256 of the bytes, as 64 lowercase hex digits; `null` where the browser has no way to make
   * one: at a plain http:// address (ADR 0057). The size alone is checked then.
   */
  readonly digest: ((bytes: ArrayBuffer) => Promise<string>) | null;
}

/**
 * Whether the host answers range requests for this address: a request for its first two bytes,
 * 206 or not. A host that answers 200 would send the whole file, so the request is stopped as
 * soon as its answer's status is known. A network error is thrown, and so is a file that is not
 * there, which says nothing about ranges.
 */
export async function answersRanges(url: string, env: Pick<FetchEnv, 'fetch'>): Promise<boolean> {
  const stop = new AbortController();
  const response = await env.fetch(url, {
    headers: { Range: 'bytes=0-1' },
    cache: 'no-store',
    signal: stop.signal,
  });
  const ranged = response.status === 206;
  stop.abort();
  if (response.status === 404) throw new ClipError('absent', `${url}: 404`);
  return ranged;
}

/** Where the answer is remembered for the session, per origin. */
export const RANGES_KEY = 'matpilot.lessons.ranges.v1';

/** The session's memory of the answer, so it is asked once per origin; storage may be missing. */
export interface RangesMemory {
  get(origin: string): boolean | undefined;
  set(origin: string, ranges: boolean): void;
}

/** A memory kept in `sessionStorage` (when the browser lets the page use it) and in the page. */
export function sessionRangesMemory(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): RangesMemory {
  const known = new Map<string, boolean>();
  const read = (): Record<string, boolean> => {
    try {
      const value: unknown = JSON.parse(storage().getItem(RANGES_KEY) ?? '{}');
      return typeof value === 'object' && value !== null ? (value as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  };
  return {
    get: (origin) =>
      known.get(origin) ?? (typeof read()[origin] === 'boolean' ? read()[origin] : undefined),
    set: (origin, ranges) => {
      known.set(origin, ranges);
      try {
        storage().setItem(RANGES_KEY, JSON.stringify({ ...read(), [origin]: ranges }));
      } catch {
        // Session storage turned off: the page's memory is enough for this page.
      }
    },
  };
}

/** Whether this origin's host answers ranges, asked once per session (by the clip's video). */
export async function rangesHere(
  origin: string,
  url: string,
  memory: RangesMemory,
  env: Pick<FetchEnv, 'fetch'>,
): Promise<boolean> {
  const known = memory.get(origin);
  if (known !== undefined) return known;
  const ranges = await answersRanges(url, env);
  memory.set(origin, ranges);
  return ranges;
}

/**
 * Fetches one of a clip's files whole and checks it against its size and SHA-256 on the list.
 * `onBytes` hears the bytes as they arrive. A network error throws a `TypeError` (the browser's),
 * anything else a `ClipError('device')`.
 */
export async function fetchClipFile(
  file: ClipFile,
  env: FetchEnv,
  onBytes: (bytes: number) => void = () => undefined,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await env.fetch(`${LESSONS_FOLDER}${file.name}`, { cache: 'no-store', signal });
  if (!response.ok) {
    const why = response.status === 404 ? 'absent' : 'device';
    throw new ClipError(why, `${file.name}: ${response.status}`);
  }
  const chunks: Uint8Array[] = [];
  let received = 0;
  const reader = response.body?.getReader();
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onBytes(received);
    }
  } else {
    const whole = new Uint8Array(await response.arrayBuffer());
    chunks.push(whole);
    received = whole.byteLength;
    onBytes(received);
  }
  // The bytes in the page's memory: what the player plays from a blob: address (2026-12-18 17:52:
  // WebKit is known to refuse media from file-backed blobs).
  const bytes = await new Blob(chunks as BlobPart[]).arrayBuffer();
  if (bytes.byteLength !== file.bytes) {
    throw new ClipError(
      'device',
      `${file.name}: ${bytes.byteLength} of ${file.bytes} bytes (HTTP ${response.status})`,
    );
  }
  if (env.digest !== null && (await env.digest(bytes)) !== file.sha256) {
    throw new ClipError(
      'device',
      `${file.name}: not the file on the list (HTTP ${response.status})`,
    );
  }
  return new Blob([bytes], {
    type: response.headers.get('content-type')?.split(';')[0] || contentTypeOf(file.name),
  });
}

/** A clip's file's type, from its name, for a file kept without one. */
export function contentTypeOf(name: string): string {
  if (name.endsWith('.mp4')) return 'video/mp4';
  if (name.endsWith('.vtt')) return 'text/vtt';
  if (name.endsWith('.jpg')) return 'image/jpeg';
  return 'application/octet-stream';
}

/**
 * Fetches all of a clip's files (`entries`, its entries on the list: {@link clipEntries}) whole,
 * checked, one after another. `onProgress` hears the bytes so far of all of them, and their total.
 */
export async function fetchClip(
  entries: readonly ClipFile[],
  env: FetchEnv,
  onProgress: (done: number, total: number) => void = () => undefined,
  signal?: AbortSignal,
): Promise<Map<string, Blob>> {
  const total = entries.reduce((sum, file) => sum + file.bytes, 0);
  const blobs = new Map<string, Blob>();
  let before = 0;
  onProgress(0, total);
  for (const file of entries) {
    signal?.throwIfAborted();
    blobs.set(
      file.name,
      await fetchClipFile(file, env, (bytes) => onProgress(before + bytes, total), signal),
    );
    before += file.bytes;
  }
  return blobs;
}

/** The player's address for a clip in a language: the host's, or a `blob:` one of its file. */
export function clipVideoUrl(
  lesson: Lesson,
  locale: ClipLocale,
  blobs: ClipBlobs | null,
  makeUrl: (blob: Blob) => string,
): string {
  const path = lessonFiles(lesson).video[locale];
  if (blobs === null) return path;
  const blob = blobs.get(path.slice(LESSONS_FOLDER.length));
  if (!blob) throw new ClipError('device', `${path} is missing from the clip's files`);
  return makeUrl(blob);
}

/**
 * A clip's captions in a language, as WebVTT text: from its files in memory, or from the host. The
 * captions of a language the clips do not speak are never among its files: they are the site's own
 * (ADR 0030 D12).
 */
export async function captionText(
  lesson: Lesson,
  locale: CaptionLocale,
  blobs: ClipBlobs | null,
  fetchText: (url: string) => Promise<string>,
): Promise<string> {
  const path = lessonFiles(lesson).captions[locale];
  if (blobs === null || !hasClips(locale)) return fetchText(path);
  const blob = blobs.get(path.slice(LESSONS_FOLDER.length));
  if (!blob) throw new ClipError('device', `${path} is missing from the clip's files`);
  return blob.text();
}
