import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { CLIP_LIST, lessonFor, type ClipFile } from './lessons';
import {
  answersRanges,
  captionText,
  chooseSource,
  ClipError,
  clipBytes,
  clipEntries,
  clipFileNames,
  clipUrls,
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
    const entries = [file('u01-moves.mp4', 'picture'), file('u01-moves.en.m4a', 'voice')];
    const { fetch } = host(Object.fromEntries(entries.map(([f, b]) => [f.name, b])));
    const progress: [number, number][] = [];
    const blobs = await fetchClip(
      entries.map(([f]) => f),
      { fetch, digest: sha256 },
      (done, total) => progress.push([done, total]),
    );
    expect([...blobs.keys()]).toEqual(['u01-moves.mp4', 'u01-moves.en.m4a']);
    expect(progress[0]).toEqual([0, 12]);
    expect(progress.at(-1)).toEqual([12, 12]);
  });
});

describe('a clip’s files', () => {
  it('are its video and both voices and captions, not its still', () => {
    expect(clipFileNames(moves)).toEqual([
      'u01-moves.en.m4a',
      'u01-moves.en.vtt',
      'u01-moves.mp4',
      'u01-moves.th.m4a',
      'u01-moves.th.vtt',
    ]);
    expect(clipEntries(moves).map((entry) => entry.name)).toEqual(clipFileNames(moves));
    const listed = CLIP_LIST.files.filter((entry) => clipFileNames(moves).includes(entry.name));
    expect(clipBytes(moves)).toBe(listed.reduce((sum, entry) => sum + entry.bytes, 0));
  });

  it('play from the host’s addresses, or from blob: addresses of the files in memory', () => {
    expect(clipUrls(moves, null, () => 'never').video).toBe('/lessons/u01-moves.mp4');
    const blobs = new Map(clipFileNames(moves).map((name) => [name, new Blob([name])]));
    let made = 0;
    const urls = clipUrls(moves, blobs, () => `blob:${++made}`);
    expect(made).toBe(3);
    expect(Object.values(urls.sound).every((url) => url.startsWith('blob:'))).toBe(true);
    // Captions are read as text and given as cues, never from a blob: address.
    expect(urls.captions.th).toBe('/lessons/u01-moves.th.vtt');
    blobs.delete('u01-moves.th.m4a');
    expect(() => clipUrls(moves, blobs, () => 'blob:x')).toThrow(ClipError);
  });

  it('give their captions as text, from memory or from the host', async () => {
    const blobs = new Map([['u01-moves.th.vtt', new Blob(['WEBVTT\n'])]]);
    expect(await captionText(moves, 'th', blobs, async () => 'never')).toBe('WEBVTT\n');
    expect(await captionText(moves, 'en', null, async (url) => `from ${url}`)).toBe(
      'from /lessons/u01-moves.en.vtt',
    );
    await expect(captionText(moves, 'en', blobs, async () => '')).rejects.toThrow(ClipError);
  });
});
