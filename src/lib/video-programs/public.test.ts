/** Which of MatPilot's videos are public, asked of YouTube by GitHub's timer and the build (ADR 0051). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LISTED_VIDEOS } from '../videos';
import {
  PUBLIC_FILE,
  TRY_AGAIN_MS,
  nextStep,
  publicOnSite,
  publicOnYouTube,
  type BuildRun,
  type Fetch,
} from './public';

const A = 'aB3_d-F7h9K';
const B = 'zZ3_d-F7h9K';
const C = 'cC3_d-F7h9K';

const answer = (body: unknown, status = 200) => ({
  ok: status < 300,
  status,
  text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
});
const said = (id: string, privacyStatus = 'public', uploadStatus = 'processed') => ({
  id,
  status: { privacyStatus, uploadStatus },
});

describe('what YouTube says', () => {
  it('is out when it is public and ready: not private, not unlisted, not still being worked on', async () => {
    const fetcher = vi.fn<Fetch>(() =>
      Promise.resolve(
        answer({ items: [said(C), said(B, 'unlisted'), said('other-video'), said(A)] }),
      ),
    );
    // A private or scheduled one is not in the answer at all.
    expect(await publicOnYouTube([A, B, C, 'dD3_d-F7h9K'], 'the-key', fetcher)).toEqual([A, C]);
    const working = answer({ items: [said(A, 'public', 'uploaded')] });
    expect(await publicOnYouTube([A], 'the-key', () => Promise.resolve(working))).toEqual([]);

    // The key is in a header, never in the address, which logs keep.
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toContain(`id=${A},${B},${C}`);
    expect(url).not.toContain('the-key');
    expect(init?.headers).toEqual({ 'x-goog-api-key': 'the-key' });
  });

  it('is asked for 50 at a time', async () => {
    const ids = Array.from({ length: 54 }, (_, n) => `video-${String(n).padStart(5, '0')}`);
    const fetcher = vi.fn<Fetch>((url) =>
      Promise.resolve(
        answer({
          items: new URL(url).searchParams
            .get('id')!
            .split(',')
            .map((id) => said(id)),
        }),
      ),
    );
    expect(await publicOnYouTube(ids, 'k', fetcher)).toEqual(ids);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('is not taken for “nothing is out” when it is no answer', async () => {
    for (const bad of [answer('no', 403), answer({}), answer('<html>')]) {
      await expect(publicOnYouTube([A], 'k', () => Promise.resolve(bad))).rejects.toThrow();
    }
  });
});

describe('what the live site says of itself', () => {
  it('is its own file, and nothing for a site from before there was one', async () => {
    const fetcher = vi.fn<Fetch>(() => Promise.resolve(answer([B, 'or=1\nX=2', 7, A])));
    // Only ids of the list pass, whatever the file holds: they go into the build's environment.
    expect(await publicOnSite([A, B, C], 'https://site', fetcher)).toEqual([A, B]);
    expect(fetcher.mock.calls[0]![0]).toBe(`https://site/${PUBLIC_FILE}`);
    expect(await publicOnSite([A], 'https://site', () => Promise.resolve(answer('', 404)))).toEqual(
      [],
    );
    for (const bad of [answer('', 500), answer({}), answer('<html>')]) {
      await expect(publicOnSite([A], 'https://site', () => Promise.resolve(bad))).rejects.toThrow();
    }
  });
});

describe('when the site is built again', () => {
  const now = Date.parse('2027-01-10T14:07:00Z');
  const run = (status: string, event: string, minutesAgo: number): BuildRun => ({
    status,
    event,
    created_at: new Date(now - minutesAgo * 60_000).toISOString(),
  });

  it('is when a film has come out, or is no longer public', () => {
    expect(nextStep([A], [A], [], now).build).toBe(false);
    expect(nextStep([A, B], [A], [run('completed', 'push', 5)], now)).toEqual({
      build: true,
      why: `${B} is public now`,
    });
    expect(nextStep([], [A], [], now)).toEqual({ build: true, why: `${A} is no longer public` });
  });

  it('is not while a build is on its way, nor over and over', () => {
    for (const status of ['queued', 'in_progress', 'waiting']) {
      expect(nextStep([A], [], [run(status, 'push', 3)], now).build, status).toBe(false);
    }
    const last = (minutes: number) => [run('completed', 'workflow_dispatch', minutes)];
    expect(nextStep([A], [], last(30), now).build).toBe(false);
    expect(nextStep([A], [], last(TRY_AGAIN_MS / 60_000), now).build).toBe(true);
  });
});

describe('the pages', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const built = async (publicIds: string) => {
    vi.resetModules();
    vi.stubEnv('VIDEOS_PUBLIC', publicIds);
    const { MATPILOT_VIDEOS } = await import('../videos');
    const { VIDEOS_OUT } = await import('./out');
    return { ids: MATPILOT_VIDEOS.map((video) => video.id), VIDEOS_OUT };
  };

  it('link to the listed videos the build was told are public, and to no others', async () => {
    const first = LISTED_VIDEOS[0]!.id;
    expect(await built('')).toEqual({ ids: [], VIDEOS_OUT: false });
    expect(await built(`${A},${first}`)).toEqual({ ids: [first], VIDEOS_OUT: true });
  });
});

describe('the work on GitHub', () => {
  const read = (name: string) =>
    readFileSync(join(process.cwd(), '.github/workflows', name), 'utf8');

  it('gives the key to two steps, and never to a pull request’s code', () => {
    const ci = read('ci.yml');
    expect(ci.split('secrets.YOUTUBE_API_KEY')).toHaveLength(2);
    expect(ci).toContain(
      "YOUTUBE_API_KEY: ${{ github.event_name != 'pull_request' && secrets.YOUTUBE_API_KEY || '' }}",
    );
    expect(read('videos.yml').split('secrets.YOUTUBE_API_KEY')).toHaveLength(2);
  });

  it('checks out every file the script reads', () => {
    const script = readFileSync(join(process.cwd(), 'scripts/videos-public.mjs'), 'utf8');
    const files = [...script.matchAll(/from '\.\.\/(src\/[^']+)'/g)].map((match) => match[1]!);
    expect(files.length).toBeGreaterThan(1);
    for (const file of files) {
      expect(read('videos.yml')).toContain(`            ${file}\n`);
      // And nothing further: the timer's job has no other file of the repository.
      expect(readFileSync(join(process.cwd(), file), 'utf8')).not.toMatch(/^import (?!type)/m);
    }
  });
});
