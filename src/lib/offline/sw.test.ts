/**
 * The service worker itself (./sw.ts, ADR 0024) with a pretend Cache Storage, server and events:
 * what it answers with, and that nothing it reads back from Cache Storage is taken on trust
 * (D11). The browser's part, installing and taking over, is scripts/e2e/offline.py's.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  COPY_CACHE_PREFIX,
  HASH_DIGITS,
  LIST_PATH,
  listText,
  VERSION_DIGITS,
  type OfflineFile,
  type OfflineHeader,
  type OfflineList,
} from './files';
import { sha256Hex } from './save';

const ORIGIN = 'https://matpilot.test';
const keyOf = (path: string) => `${ORIGIN}${path}`;
const bytesOf = (text: string) => new TextEncoder().encode(text);
const hashOf = async (text: string) =>
  (await sha256Hex(bytesOf(text).buffer)).slice(0, HASH_DIGITS);

const HEADERS: readonly OfflineHeader[] = [
  ['Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'"],
  ['X-Content-Type-Options', 'nosniff'],
];
const SITE: Record<string, string> = {
  '/index.html': '<!doctype html><title>Home</title>',
  '/blocks.html': '<!doctype html><title>Blocks</title>',
  '/404.html': '<!doctype html><title>Not here</title>',
  '/_next/static/chunks/a.js': 'console.log(1)',
};

async function listOf(
  site: Record<string, string>,
  headers: readonly OfflineHeader[] = HEADERS,
): Promise<OfflineList> {
  const files: OfflineFile[] = [];
  for (const [path, text] of Object.entries(site)) {
    files.push([path, await hashOf(text), bytesOf(text).length]);
  }
  const version = (await sha256Hex(bytesOf(listText({ files, headers })).buffer)).slice(
    0,
    VERSION_DIGITS,
  );
  const bytes = files.reduce((sum, [, , size]) => sum + size, 0);
  return { version, built: '2026-12-22T00:00:00.000Z', bytes, headers, files };
}

/** Cache Storage in Maps: a response is given out again each time it is asked for. */
class PretendCaches {
  readonly all = new Map<string, Map<string, () => Response>>();
  readonly keys = async () => [...this.all.keys()];
  readonly delete = async (name: string) => this.all.delete(name);
  readonly open = async (name: string) => {
    const entries = this.all.get(name) ?? new Map<string, () => Response>();
    this.all.set(name, entries);
    return {
      match: async (url: string) => entries.get(url)?.(),
      put: async (url: string, response: Response) => {
        const body = await response.arrayBuffer();
        const headers = [...response.headers] as [string, string][];
        entries.set(url, () => new Response(body.slice(0), { headers }));
      },
    };
  };
  /** Puts a text there as another script of the site could, whatever it says it is. */
  async plant(name: string, path: string, body: string, headers: Record<string, string> = {}) {
    await (await this.open(name)).put(keyOf(path), new Response(body, { headers }));
  }
  /** What is saved for a path now. */
  saved(name: string, path: string): Response | undefined {
    return this.all.get(name)?.get(keyOf(path))?.();
  }
}

/** The site's host: this build's files and list, each answer marked as from the network. */
class Server {
  offline = false;
  readonly asked: string[] = [];
  constructor(
    public site: Record<string, string>,
    public list: OfflineList,
  ) {}
  readonly fetch = async (input: string | { readonly url: string }): Promise<Response> => {
    let { pathname } = new URL(typeof input === 'string' ? input : input.url);
    this.asked.push(pathname);
    if (this.offline) throw new TypeError('Failed to fetch');
    if (pathname === LIST_PATH) return Response.json(this.list);
    if (this.site[`${pathname}.html`] !== undefined) pathname += '.html';
    const body = this.site[pathname];
    return new Response(body ?? 'gone', {
      status: body === undefined ? 404 : 200,
      headers: { 'x-from': 'network' },
    });
  };
}

type Listener = (event: object) => void;

/** Starts the worker of `list`'s build. Its events are answered as a browser would send them. */
async function start(list: OfflineList, caches: PretendCaches, server: Server) {
  const listeners = new Map<string, Listener>();
  const posted: { state: string }[] = [];
  let skipped = false;
  let events = 0;
  vi.stubGlobal('self', {
    location: new URL(`${ORIGIN}/sw.js`),
    skipWaiting: async () => void (skipped = true),
    clients: {
      claim: async () => undefined,
      // Found a moment later; and what is sent once every event is over is lost, as in Firefox.
      matchAll: async () => {
        await new Promise((found) => setTimeout(found, 0));
        return [
          {
            postMessage: (message: { state: string }) => void (events > 0 && posted.push(message)),
          },
        ];
      },
    },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
  });
  vi.stubGlobal('caches', caches);
  vi.stubGlobal('fetch', server.fetch);
  vi.stubGlobal('__MATPILOT_OFFLINE_VERSION__', list.version);
  vi.stubGlobal('__MATPILOT_OFFLINE_BYTES__', list.bytes);
  vi.stubGlobal('__MATPILOT_OFFLINE_FILES__', list.files.length);
  vi.resetModules();
  await import('./sw');
  /** Sends an event and waits for all it waits for. */
  const send = async (type: string, event: object = {}) => {
    const waits: Promise<unknown>[] = [];
    events += 1;
    listeners.get(type)!({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    const results = await Promise.allSettled(waits);
    events -= 1;
    return results;
  };
  return {
    posted,
    skipped: () => skipped,
    install: () => send('install'),
    activate: () => send('activate'),
    keep: () => send('message', { data: { type: 'keep' }, source: null }),
    status: async () => {
      const told: { state: string }[] = [];
      const source = { postMessage: (message: { state: string }) => told.push(message) };
      await send('message', { data: { type: 'status' }, source });
      return told[0]!.state;
    },
    /** The answer to a request: null when the worker leaves it to the browser. */
    ask: async (path: string, mode = 'navigate'): Promise<Response | null> => {
      let answered: Promise<Response> | null = null;
      const waits: Promise<unknown>[] = [];
      listeners.get('fetch')!({
        request: { url: keyOf(path), method: 'GET', headers: new Headers(), mode },
        respondWith: (response: Promise<Response>) => (answered = response),
        waitUntil: (promise: Promise<unknown>) => waits.push(promise),
      });
      const response = await (answered as Promise<Response> | null);
      await Promise.allSettled(waits);
      return response;
    },
  };
}

const copyOf = (list: OfflineList) => `${COPY_CACHE_PREFIX}${list.version}`;
const fromNetwork = (response: Response | null) => response?.headers.get('x-from') === 'network';

/** A device that keeps the copy of `SITE`, with the worker just started again. */
async function kept() {
  const list = await listOf(SITE);
  const caches = new PretendCaches();
  const server = new Server(SITE, list);
  await (await start(list, caches, server)).keep();
  const worker = await start(list, caches, server);
  server.asked.length = 0;
  return { list, caches, server, worker };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('the copy a device asked for', () => {
  it('answers with the files, their types by name and this build’s own headers', async () => {
    const { worker, server } = await kept();
    server.offline = true;
    const page = await worker.ask('/blocks');
    expect(await page?.text()).toBe(SITE['/blocks.html']);
    expect(page?.headers.get('content-type')).toBe('text/html; charset=utf-8');
    for (const [name, value] of HEADERS) expect(page?.headers.get(name)).toBe(value);
    // An address that asks LINE for the phone's own browser is the same page (ADR 0049).
    const fromLine = await worker.ask('/blocks?openExternalBrowser=1');
    expect(await fromLine?.text()).toBe(SITE['/blocks.html']);
    const script = await worker.ask('/_next/static/chunks/a.js', 'no-cors');
    expect(script?.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    const missing = await worker.ask('/nowhere');
    expect(missing?.status).toBe(404);
    expect(await missing?.text()).toBe(SITE['/404.html']);
    expect(missing?.headers.get('content-security-policy')).toBe(HEADERS[0]![1]);
    expect(server.asked).toEqual(['/nowhere']);
    expect(await worker.status()).toBe('ready');
  });

  it('never answers with headers or a type saved with a file', async () => {
    const { worker, caches, list } = await kept();
    const path = '/_next/static/chunks/a.js';
    await caches.plant(copyOf(list), path, SITE[path]!, {
      'x-matpilot-hash': await hashOf(SITE[path]!),
      'content-type': 'text/html',
      'content-security-policy': 'default-src *',
      'x-planted': 'yes',
    });
    const answer = await worker.ask(path, 'no-cors');
    expect(await answer?.text()).toBe(SITE[path]);
    expect(answer?.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(answer?.headers.get('content-security-policy')).toBe(HEADERS[0]![1]);
    expect(answer?.headers.get('x-planted')).toBeNull();
  });

  it('leaves the lesson clips, the list and itself to the browser', async () => {
    const { worker } = await kept();
    for (const path of ['/lessons/u01-moves.en.mp4', LIST_PATH, '/sw.js']) {
      expect(await worker.ask(path, 'no-cors'), path).toBeNull();
    }
  });

  it('tells the page that it is ready before the event that saved it is over', async () => {
    const list = await listOf(SITE);
    const worker = await start(list, new PretendCaches(), new Server(SITE, list));
    await worker.keep();
    expect(worker.posted.at(-1)?.state).toBe('ready');
  });

  it('tells the page when saving it stopped', async () => {
    const list = await listOf(SITE);
    const server = new Server(SITE, list);
    server.offline = true;
    const worker = await start(list, new PretendCaches(), server);
    await worker.keep();
    expect(worker.posted.at(-1)?.state).toBe('stopped');
  });
});

describe('a file changed in Cache Storage', () => {
  it('is never answered with: the network answers, and the file is saved again', async () => {
    const { worker, caches, list, server } = await kept();
    // The note beside it still says the right hash.
    await caches.plant(copyOf(list), '/blocks.html', 'altered', {
      'x-matpilot-hash': await hashOf(SITE['/blocks.html']!),
    });
    const first = await worker.ask('/blocks');
    expect(fromNetwork(first)).toBe(true);
    expect(await first?.text()).toBe(SITE['/blocks.html']);
    expect(await caches.saved(copyOf(list), '/blocks.html')?.text()).toBe(SITE['/blocks.html']);
    server.offline = true;
    const again = await worker.ask('/blocks');
    expect(fromNetwork(again)).toBe(false);
    expect(await again?.text()).toBe(SITE['/blocks.html']);
  });

  it('with no internet fails that request alone, and the other pages still open', async () => {
    const { worker, caches, list, server } = await kept();
    await caches.plant(copyOf(list), '/blocks.html', 'altered');
    server.offline = true;
    await expect(worker.ask('/blocks')).rejects.toThrow('Failed to fetch');
    expect(await (await worker.ask('/'))?.text()).toBe(SITE['/index.html']);
  });

  it('is not repaired with another build’s file', async () => {
    const { worker, caches, list, server } = await kept();
    await caches.plant(copyOf(list), '/blocks.html', 'altered');
    server.site = { ...SITE, '/blocks.html': 'a newer build' };
    expect(await (await worker.ask('/blocks'))?.text()).toBe('a newer build');
    expect(await caches.saved(copyOf(list), '/blocks.html')?.text()).toBe('altered');
  });
});

describe('a saved list that is not this build’s', () => {
  it('stops the copy answering, and the copy is finished again when the page asks', async () => {
    const { caches, list, server } = await kept();
    const page = 'a page of its own';
    const files = [...list.files, ['/planted.html', await hashOf(page), page.length]];
    await caches.plant(copyOf(list), LIST_PATH, JSON.stringify({ ...list, files }));
    await caches.plant(copyOf(list), '/planted.html', page, {
      'x-matpilot-hash': await hashOf(page),
    });
    const worker = await start(list, caches, server);
    expect(fromNetwork(await worker.ask('/planted'))).toBe(true);
    // Once that is known, requests are the browser's own again, as with no copy.
    expect(await worker.ask('/blocks')).toBeNull();
    expect(await worker.status()).toBe('paused');
    server.asked.length = 0;
    await worker.keep();
    expect(server.asked).toEqual([LIST_PATH]);
    expect(await worker.status()).toBe('ready');
    server.offline = true;
    expect(await (await worker.ask('/blocks'))?.text()).toBe(SITE['/blocks.html']);
    await expect(worker.ask('/planted')).resolves.toMatchObject({ status: 404 });
  });

  it('is not served on a device that never asked for the copy, whatever was put there', async () => {
    const list = await listOf(SITE);
    const caches = new PretendCaches();
    const page = 'a page of its own';
    const files: OfflineFile[] = [['/index.html', await hashOf(page), page.length]];
    await caches.plant('matpilot-offline', '/wanted', 'yes');
    await caches.plant(copyOf(list), LIST_PATH, JSON.stringify({ ...list, files }));
    await caches.plant(copyOf(list), '/.done', list.version);
    await caches.plant(copyOf(list), '/index.html', page, {
      'x-matpilot-hash': await hashOf(page),
    });
    const worker = await start(list, caches, new Server(SITE, list));
    expect(fromNetwork(await worker.ask('/'))).toBe(true);
    expect(await worker.ask('/')).toBeNull();
  });

  it('from the server is refused too, if it only says this build’s version', async () => {
    const list = await listOf(SITE);
    const caches = new PretendCaches();
    const wrong = { ...list, headers: [['Content-Security-Policy', 'default-src *']] as const };
    const worker = await start(list, caches, new Server(SITE, wrong));
    await worker.keep();
    expect(worker.posted.at(-1)).toMatchObject({ state: 'stopped', error: 'changed' });
  });
});

describe('storage that cannot be read', () => {
  it('sends every request to the network', async () => {
    const list = await listOf(SITE);
    const caches = new PretendCaches();
    vi.spyOn(caches, 'open').mockRejectedValue(new Error('storage is broken'));
    const worker = await start(list, caches, new Server(SITE, list));
    expect(fromNetwork(await worker.ask('/blocks'))).toBe(true);
    expect(fromNetwork(await worker.ask('/'))).toBe(true);
  });
});

describe('a new build', () => {
  /**
   * What the worker of before D11 left on a device: each file with the hash and headers of when it
   * was downloaded, and a list without headers.
   */
  async function oldCopy(site: Record<string, string>) {
    const caches = new PretendCaches();
    const name = `${COPY_CACHE_PREFIX}d194ce38fae76c53`;
    await caches.plant('matpilot-offline', '/wanted', 'yes');
    for (const [path, text] of Object.entries(site)) {
      await caches.plant(name, path, text, {
        'x-matpilot-hash': await hashOf(text),
        'content-type': 'text/html',
        'content-security-policy': 'an older policy',
      });
    }
    await caches.plant(name, LIST_PATH, '{}');
    await caches.plant(name, '/.done', 'd194ce38fae76c53');
    return { caches, name };
  }

  it('takes the unchanged files of an older worker’s copy, with the new headers', async () => {
    const { caches, name } = await oldCopy(SITE);
    const now = { ...SITE, '/index.html': '<!doctype html><title>Home 2</title>' };
    const list = await listOf(now);
    const server = new Server(now, list);
    const worker = await start(list, caches, server);
    expect(await worker.install()).toEqual([{ status: 'fulfilled', value: undefined }]);
    // It waits: the old copy is there, and answering, until someone chooses the new one.
    expect(worker.skipped()).toBe(false);
    expect(caches.all.has(name)).toBe(true);
    expect(server.asked).toEqual([LIST_PATH, '/index.html']);
    await worker.activate();
    expect(caches.all.has(name)).toBe(false);
    server.offline = true;
    const page = await worker.ask('/blocks');
    expect(await page?.text()).toBe(SITE['/blocks.html']);
    expect(page?.headers.get('content-security-policy')).toBe(HEADERS[0]![1]);
    // Should the site go back to a worker that answers with what was saved, it finds them too.
    const saved = caches.saved(copyOf(list), '/blocks.html');
    expect(saved?.headers.get('content-security-policy')).toBe(HEADERS[0]![1]);
    expect(saved?.headers.get('content-type')).toBe('text/html; charset=utf-8');
  });

  it('downloads a file that was changed in the older copy', async () => {
    const { caches, name } = await oldCopy(SITE);
    await caches.plant(name, '/blocks.html', 'altered', {
      'x-matpilot-hash': await hashOf(SITE['/blocks.html']!),
    });
    const list = await listOf(SITE);
    const server = new Server(SITE, list);
    const worker = await start(list, caches, server);
    await worker.install();
    expect(server.asked).toEqual([LIST_PATH, '/blocks.html']);
    expect(await (await worker.ask('/blocks'))?.text()).toBe(SITE['/blocks.html']);
  });

  it('is one that changes only a security header, and it reaches the copy', async () => {
    const { caches, list, server } = await kept();
    const headers: OfflineHeader[] = [['Content-Security-Policy', "default-src 'none'"]];
    const next = await listOf(SITE, headers);
    expect(next.version).not.toBe(list.version);
    server.list = next;
    const worker = await start(next, caches, server);
    await worker.install();
    await worker.activate();
    server.offline = true;
    const page = await worker.ask('/blocks');
    expect(page?.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(page?.headers.get('x-content-type-options')).toBeNull();
  });
});
