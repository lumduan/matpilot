import { describe, expect, it } from 'vitest';
import { HASH_DIGITS, listText, type OfflineFile, type OfflineList } from './files';
import {
  saveFiles,
  SaveStopped,
  sha256Hex,
  stopReason,
  type SaveProgress,
  type Shelf,
} from './save';

const encoder = new TextEncoder();

/** A site: each path's text. */
const SITE: Record<string, string> = {
  '/index.html': '<!doctype html><title>MatPilot</title>',
  '/blocks.html': '<!doctype html><title>Blocks</title>',
  '/_next/static/chunks/app.js': 'console.log(1)',
  '/vendor/mpy-cross-v6.wasm': 'wasm bytes',
};

async function hashOf(text: string): Promise<string> {
  return (await sha256Hex(encoder.encode(text).buffer)).slice(0, HASH_DIGITS);
}

async function listOf(site: Record<string, string>): Promise<OfflineList> {
  const files: OfflineFile[] = [];
  for (const [path, text] of Object.entries(site)) {
    files.push([path, await hashOf(text), encoder.encode(text).length]);
  }
  const bytes = files.reduce((sum, [, , size]) => sum + size, 0);
  return {
    version: (await sha256Hex(encoder.encode(listText(files)).buffer)).slice(0, 16),
    built: '2026-12-06T12:00:00.000Z',
    bytes,
    files,
  };
}

/** A shelf in a Map, as the service worker's cache keeps them. */
function mapShelf(): Shelf & { entries: Map<string, { hash: string; response: Response }> } {
  const entries = new Map<string, { hash: string; response: Response }>();
  return {
    entries,
    hashOf: async (path) => entries.get(path)?.hash,
    get: async (path) => entries.get(path)?.response.clone(),
    put: async (path, hash, response) => {
      entries.set(path, { hash, response });
    },
  };
}

/** A server for the site that counts its downloads. */
function server(site: Record<string, string>) {
  const asked: string[] = [];
  const download = async (path: string) => {
    asked.push(path);
    const text = site[path];
    if (text === undefined) return new Response('not found', { status: 404 });
    return new Response(text, {
      headers: {
        'content-type': path.endsWith('.html') ? 'text/html' : 'application/octet-stream',
        'content-security-policy': "default-src 'self'",
        'x-frame-options': 'DENY',
        'content-encoding': 'gzip',
        'cf-ray': '12345-BKK',
      },
    });
  };
  return { asked, download };
}

describe('saveFiles', () => {
  it('saves every file checked against its hash, with its type and security headers', async () => {
    const list = await listOf(SITE);
    const shelf = mapShelf();
    const { asked, download } = server(SITE);
    const progress: SaveProgress[] = [];
    const result = await saveFiles({
      list,
      shelf,
      older: [],
      download,
      digest: sha256Hex,
      onProgress: (now) => progress.push(now),
    });
    expect(result).toBe('done');
    expect(asked.sort()).toEqual(Object.keys(SITE).sort());
    for (const [path, hash] of list.files) {
      const saved = shelf.entries.get(path);
      expect(saved?.hash).toBe(hash);
      expect(await saved?.response.clone().text()).toBe(SITE[path]);
    }
    const page = shelf.entries.get('/index.html')?.response;
    expect(page?.headers.get('content-type')).toBe('text/html');
    expect(page?.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(page?.headers.get('x-frame-options')).toBe('DENY');
    // The body is kept decoded, and a proxy's own headers are not kept.
    expect(page?.headers.get('content-encoding')).toBeNull();
    expect(page?.headers.get('cf-ray')).toBeNull();
    expect(progress.at(-1)).toEqual({
      filesDone: list.files.length,
      filesTotal: list.files.length,
      bytesDone: list.bytes,
      bytesTotal: list.bytes,
    });
  });

  it('copies the files a new build did not change from the older copy', async () => {
    const shelf = mapShelf();
    const older = mapShelf();
    await saveFiles({
      list: await listOf(SITE),
      shelf: older,
      older: [],
      download: server(SITE).download,
      digest: sha256Hex,
    });
    const changed = { ...SITE, '/blocks.html': '<!doctype html><title>Blocks 2</title>' };
    const { asked, download } = server(changed);
    expect(
      await saveFiles({
        list: await listOf(changed),
        shelf,
        older: [older],
        download,
        digest: sha256Hex,
      }),
    ).toBe('done');
    expect(asked).toEqual(['/blocks.html']);
    expect(await shelf.entries.get('/index.html')?.response.clone().text()).toBe(
      SITE['/index.html'],
    );
  });

  it('pauses when told, and the next call goes on where it stopped', async () => {
    const list = await listOf(SITE);
    const shelf = mapShelf();
    const first = server(SITE);
    let allowed = 2;
    const paused = await saveFiles({
      list,
      shelf,
      older: [],
      download: first.download,
      digest: sha256Hex,
      parallel: 1,
      keepGoing: () => allowed-- > 0,
    });
    expect(paused).toBe('paused');
    expect(first.asked).toHaveLength(2);
    const second = server(SITE);
    expect(
      await saveFiles({ list, shelf, older: [], download: second.download, digest: sha256Hex }),
    ).toBe('done');
    expect(second.asked).toHaveLength(Object.keys(SITE).length - 2);
  });

  it('stops when the server has another build: never a mix of two', async () => {
    const list = await listOf(SITE);
    const newer = server({ ...SITE, '/blocks.html': 'a newer build' });
    const error = await saveFiles({
      list,
      shelf: mapShelf(),
      older: [],
      download: newer.download,
      digest: sha256Hex,
      parallel: 1,
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SaveStopped);
    expect(error).toMatchObject({ reason: 'changed', path: '/blocks.html' });
  });

  it('stops when a file is gone (changed) or the server fails (network)', async () => {
    const list = await listOf(SITE);
    const gone = { ...SITE };
    delete gone['/blocks.html'];
    await expect(
      saveFiles({
        list,
        shelf: mapShelf(),
        older: [],
        download: server(gone).download,
        digest: sha256Hex,
      }),
    ).rejects.toMatchObject({ reason: 'changed' });
    const failing = async () => new Response('busy', { status: 503 });
    await expect(
      saveFiles({ list, shelf: mapShelf(), older: [], download: failing, digest: sha256Hex }),
    ).rejects.toMatchObject({ reason: 'network' });
  });

  it('tries a download three times before saying the internet is gone', async () => {
    const list = await listOf({ '/index.html': SITE['/index.html'] ?? '' });
    let calls = 0;
    const flaky = async (path: string) => {
      calls += 1;
      if (calls < 3) throw new TypeError('Failed to fetch');
      return server(SITE).download(path);
    };
    expect(
      await saveFiles({ list, shelf: mapShelf(), older: [], download: flaky, digest: sha256Hex }),
    ).toBe('done');
    const down = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(
      saveFiles({ list, shelf: mapShelf(), older: [], download: down, digest: sha256Hex }),
    ).rejects.toMatchObject({ reason: 'network', path: '/index.html' });
  });

  it('says when the device has no space left', async () => {
    const list = await listOf(SITE);
    const full: Shelf = {
      hashOf: async () => undefined,
      get: async () => undefined,
      put: async () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    await expect(
      saveFiles({
        list,
        shelf: full,
        older: [],
        download: server(SITE).download,
        digest: sha256Hex,
      }),
    ).rejects.toMatchObject({ reason: 'space' });
    expect(stopReason(new Error('?'))).toBe('other');
  });
});
