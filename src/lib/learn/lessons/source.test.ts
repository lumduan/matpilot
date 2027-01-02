import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { CLIP_LIST, lessonFor, type ClipFile } from './lessons';
import {
  answersRanges,
  canMoveTo,
  captionText,
  chooseSource,
  ClipError,
  clipBytes,
  clipEntries,
  clipFileNames,
  clipVideoName,
  clipVideoUrl,
  failureOf,
  fetchClip,
  fetchClipFile,
  rangesHere,
  RANGES_KEY,
  sessionRangesMemory,
} from './source';

const sha256 = async (bytes: ArrayBuffer) =>
  createHash('sha256').update(new Uint8Array(bytes)).digest('hex');

/** A clip file on a pretend list, and its bytes. */
function file(name: string, text: string): [ClipFile, Uint8Array<ArrayBuffer>] {
  const bytes = new Uint8Array(new TextEncoder().encode(text));
  return [
    { name, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') },
    bytes,
  ];
}

/** A host serving these files, whole, and saying 206 or 200 to a range request. */
function host(files: Record<string, Uint8Array<ArrayBuffer>>, ranges = true) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    asked.push({ url, init });
    const name = url.replace('/lessons/', '');
    const bytes = files[name];
    if (!bytes) return new Response('no', { status: 404 });
    const range = new Headers(init?.headers).get('range');
    if (range && ranges) return new Response(bytes.slice(0, 2), { status: 206 });
    return new Response(bytes, { status: 200, headers: { 'content-type': 'video/mp4' } });
  });
  return { fetch, asked };
}

const moves = lessonFor('moves')!;

describe('where a lesson clip plays from (ADR 0030 D10)', () => {
  it('plays a saved clip from its copy; else streams where ranges work; else fetches it whole', () => {
    expect(chooseSource({ saved: true, ranges: false })).toBe('saved');
    expect(chooseSource({ saved: true, ranges: true })).toBe('saved');
    expect(chooseSource({ saved: false, ranges: true })).toBe('stream');
    expect(chooseSource({ saved: false, ranges: false })).toBe('whole');
  });

  it('asks the host for two bytes, and stops a whole file answered instead', async () => {
    const [mp4, bytes] = file('u01-moves.mp4', 'video bytes');
    for (const ranged of [true, false]) {
      const { fetch, asked } = host({ [mp4.name]: bytes }, ranged);
      expect(await answersRanges('/lessons/u01-moves.mp4', { fetch })).toBe(ranged);
      expect(new Headers(asked[0]?.init?.headers).get('range')).toBe('bytes=0-1');
      expect(asked[0]?.init?.cache).toBe('no-store');
      expect(asked[0]?.init?.signal?.aborted).toBe(true);
    }
  });

  it('takes a file that is not there as such, and learns nothing of the host from it', async () => {
    const { fetch } = host({}, true);
    const memory = sessionRangesMemory(() => ({ getItem: () => null, setItem: () => undefined }));
    const asked = rangesHere('http://192.168.1.20:8000', '/lessons/u01-moves.mp4', memory, {
      fetch,
    });
    const error = await asked.catch((e: unknown) => e);
    expect(failureOf(error, true, true)).toBe('absent');
    expect(memory.get('http://192.168.1.20:8000')).toBeUndefined();
    const [mp4] = file('u01-moves.mp4', 'x');
    const whole = await fetchClipFile(mp4, { fetch, digest: sha256 }).catch((e: unknown) => e);
    expect(failureOf(whole, true, true)).toBe('absent');
  });

  it('says that a clip is on matpilot.org only in a copy, never on matpilot.org', () => {
    const missing = new ClipError('absent', 'u01-moves.mp4: 404');
    const at = (href: string) => {
      vi.stubGlobal('location', { href });
      return failureOf(missing, true);
    };
    expect(at('http://192.168.1.20:8000/learn')).toBe('absent');
    expect(at('http://localhost:8000/learn')).toBe('absent');
    expect(at('https://matpilot.org/learn')).toBe('device');
    expect(at('https://dev.matpilot.pages.dev/learn')).toBe('device');
    vi.unstubAllGlobals();
  });

  it('asks once per origin and session, remembered even where session storage is off', async () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    };
    const { fetch } = host({ 'u01-moves.mp4': new Uint8Array(10) }, false);
    const memory = sessionRangesMemory(() => storage);
    expect(
      await rangesHere('https://dev.example', '/lessons/u01-moves.mp4', memory, { fetch }),
    ).toBe(false);
    expect(
      await rangesHere('https://dev.example', '/lessons/u01-moves.mp4', memory, { fetch }),
    ).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(kept.get(RANGES_KEY) ?? '{}')).toEqual({ 'https://dev.example': false });
    // A new page of the same session reads it back.
    expect(sessionRangesMemory(() => storage).get('https://dev.example')).toBe(false);
    const off = sessionRangesMemory(() => {
      throw new Error('storage turned off');
    });
    off.set('https://matpilot.org', true);
    expect(off.get('https://matpilot.org')).toBe(true);
  });

  it('says "needs the internet" only offline or for a network error', () => {
    expect(failureOf(new Error('decode'), false)).toBe('offline');
    expect(failureOf(new TypeError('Failed to fetch'), true)).toBe('offline');
    expect(failureOf(new ClipError('device', 'damaged'), true)).toBe('device');
    expect(failureOf(new Error('decode'), true)).toBe('device');
    expect(failureOf(null, true)).toBe('device');
  });
});

describe('fetching a clip whole', () => {
  it('checks each file against its size and SHA-256, and reports the bytes', async () => {
    const [mp4, bytes] = file('u01-moves.mp4', 'the picture');
    const { fetch } = host({ [mp4.name]: bytes });
    const heard: number[] = [];
    const blob = await fetchClipFile(mp4, { fetch, digest: sha256 }, (n) => heard.push(n));
    expect(blob.size).toBe(mp4.bytes);
    expect(blob.type).toBe('video/mp4');
    expect(heard.at(-1)).toBe(mp4.bytes);
    const wrong = { ...mp4, sha256: '0'.repeat(64) };
    await expect(fetchClipFile(wrong, { fetch, digest: sha256 })).rejects.toThrow(ClipError);
    // At a plain http:// address the browser makes no SHA-256: the size alone is checked.
    expect((await fetchClipFile(wrong, { fetch, digest: null })).size).toBe(mp4.bytes);
    await expect(
      fetchClipFile({ ...mp4, bytes: mp4.bytes + 1 }, { fetch, digest: null }),
    ).rejects.toThrow(ClipError);
    await expect(
      fetchClipFile({ ...mp4, name: 'u01-moves.th.vtt' }, { fetch, digest: sha256 }),
    ).rejects.toThrow(ClipError);
  });

  it('lets a network error through, as the browser throws it', async () => {
    const [mp4] = file('u01-moves.mp4', 'x');
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const error = await fetchClipFile(mp4, { fetch, digest: sha256 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TypeError);
    expect(failureOf(error, true)).toBe('offline');
  });

  it('fetches every file of a clip, its progress over all of them', async () => {
    const entries = [file('u01-moves.en.mp4', 'picture'), file('u01-moves.en.vtt', 'words')];
    const { fetch } = host(Object.fromEntries(entries.map(([f, b]) => [f.name, b])));
    const progress: [number, number][] = [];
    const blobs = await fetchClip(
      entries.map(([f]) => f),
      { fetch, digest: sha256 },
      (done, total) => progress.push([done, total]),
    );
    expect([...blobs.keys()]).toEqual(['u01-moves.en.mp4', 'u01-moves.en.vtt']);
    expect(progress[0]).toEqual([0, 12]);
    expect(progress.at(-1)).toEqual([12, 12]);
  });
});

describe('a clip’s files', () => {
  it('are, in a language, its clip with that voice in it and both captions, not its still', () => {
    expect(clipFileNames(moves, 'en')).toEqual([
      'u01-moves.en.mp4',
      'u01-moves.en.vtt',
      'u01-moves.th.vtt',
    ]);
    expect(clipFileNames(moves, 'th')).toEqual([
      'u01-moves.en.vtt',
      'u01-moves.th.mp4',
      'u01-moves.th.vtt',
    ]);
    expect(clipVideoName(moves, 'th')).toBe('u01-moves.th.mp4');
    for (const locale of ['en', 'th'] as const) {
      expect(clipEntries(moves, locale).map((entry) => entry.name)).toEqual(
        clipFileNames(moves, locale),
      );
      const listed = CLIP_LIST.files.filter((entry) =>
        clipFileNames(moves, locale).includes(entry.name),
      );
      expect(clipBytes(moves, locale)).toBe(listed.reduce((sum, entry) => sum + entry.bytes, 0));
    }
    // A language is about half of what the clip in both would be (D8: save the language in use).
    const both = CLIP_LIST.files
      .filter((entry) => entry.name.startsWith('u01-moves.') && !entry.name.endsWith('.jpg'))
      .reduce((sum, entry) => sum + entry.bytes, 0);
    expect(clipBytes(moves, 'en') / both).toBeLessThan(0.55);
  });

  it('play from the host’s address, or from a blob: address of the file in memory', () => {
    expect(clipVideoUrl(moves, 'th', null, () => 'never')).toBe('/lessons/u01-moves.th.mp4');
    const blobs = new Map(clipFileNames(moves, 'en').map((name) => [name, new Blob([name])]));
    let made = 0;
    expect(clipVideoUrl(moves, 'en', blobs, () => `blob:${++made}`)).toBe('blob:1');
    expect(made).toBe(1);
    // The other language's clip is not among this language's files.
    expect(() => clipVideoUrl(moves, 'th', blobs, () => 'blob:x')).toThrow(ClipError);
  });

  it('can be moved to a moment only where the host lets the browser jump', () => {
    const media = (ranges: Array<[number, number]> | null) => ({
      seekable:
        ranges === null
          ? undefined
          : {
              length: ranges.length,
              start: (i: number) => ranges[i]![0],
              end: (i: number) => ranges[i]![1],
            },
    });
    expect(canMoveTo(media(null), 99)).toBe(true);
    // A host that answers no ranges: only the start.
    expect(canMoveTo(media([[0, 0]]), 0)).toBe(true);
    expect(canMoveTo(media([[0, 0]]), 5)).toBe(false);
    expect(canMoveTo(media([[0, 158.7]]), 158.7)).toBe(true);
  });

  it('give their captions as text, from memory or from the host', async () => {
    const blobs = new Map([['u01-moves.th.vtt', new Blob(['WEBVTT\n'])]]);
    expect(await captionText(moves, 'th', blobs, async () => 'never')).toBe('WEBVTT\n');
    expect(await captionText(moves, 'en', null, async (url) => `from ${url}`)).toBe(
      'from /lessons/u01-moves.en.vtt',
    );
    await expect(captionText(moves, 'en', blobs, async () => '')).rejects.toThrow(ClipError);
    // Captions in a language the clips do not speak are the site's, not the clip's files (D12).
    expect(await captionText(moves, 'es', blobs, async (url) => `from ${url}`)).toBe(
      'from /lesson-captions/u01-moves.es.vtt',
    );
  });
});
