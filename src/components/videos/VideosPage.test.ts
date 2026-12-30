// @vitest-environment jsdom
/**
 * The Videos page by the visitor's clock (ADR 0051), as a browser gets it: the page is built at one
 * time, and opened at another. Two videos are on the list here, and visitors are told the next day.
 */
import { act, createElement, type ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/videos', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/videos')>();
  const videos = [
    { id: 'aaaaaaaaaaa', title: 'video.watch', episode: 's1-e1', project: 'lane-keeping' },
    { id: 'bbbbbbbbbbb', title: 'video.watch', episode: 's1-e2', project: 'adaptive-cruise' },
  ].map((video) => ({ ...video, listed: '' })) as import('@/lib/videos').MatPilotVideo[];
  return {
    ...actual,
    MATPILOT_VIDEOS: videos,
    videoHref: (id: string) => actual.videoHref(id, videos),
  };
});
vi.mock('@/lib/video-programs/calendar', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/video-programs/calendar')>()),
  SHOW_NEXT_DAY: true,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => '/videos',
}));
vi.mock('next/link', () => ({
  default: ({ children, ...rest }: { children?: ReactNode }) => createElement('a', rest, children),
}));
vi.mock('@/hooks/useOffline', () => ({ useOffline: () => ({ view: { online: true } }) }));
// The rest of the top bar has clocks and stores of its own.
vi.mock('@/components/offline/OfflineButton', () => ({ OfflineButton: () => null }));
vi.mock('@/components/SoundMenu', () => ({ SoundMenu: () => null }));
vi.mock('@/components/ThemeMenu', () => ({ ThemeMenu: () => null }));
vi.mock('@/components/LanguageMenu', () => ({ LanguageMenu: () => null }));

import { episodeMoment, lastChange, shownFrom } from '@/lib/video-programs/calendar';

const MINUTE = 60_000;
const FIRST = shownFrom('s1-e1');
const SECOND = shownFrom('s1-e2');
const THIRD = shownFrom('s1-e3');

let root: Root | undefined;
let host: HTMLDivElement;
let complaints: unknown[];

/** The page built at one time and opened at another, the clock running from there. */
async function open(built: number, opened: number): Promise<string> {
  vi.setSystemTime(built);
  vi.stubEnv('VIDEO_CLOCK', String(lastChange(built)));
  vi.resetModules();
  const { VideosPage } = await import('./VideosPage');
  const html = renderToString(createElement(VideosPage));
  vi.setSystemTime(opened);
  host.innerHTML = html;
  await act(async () => {
    root = hydrateRoot(host, createElement(VideosPage), {
      onRecoverableError: (error) => complaints.push(error),
    });
  });
  return html;
}

const cards = () => [...host.querySelectorAll('.videos-episode')].map((card) => card.id);
const next = () => host.querySelector<HTMLElement>('[data-testid=videos-next]');
const nav = () => host.querySelectorAll('.studio-nav [data-testid=nav-videos]').length;
const watch = (id: string) => host.querySelector<HTMLElement>(`[data-testid=watch-${id}]`)!;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  complaints = [];
  vi.spyOn(console, 'error').mockImplementation((...said) => complaints.push(said));
  window.history.replaceState(null, '', '/videos');
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  // What React says of a page that is not what was built, or of anything else.
  expect(complaints).toEqual([]);
});

describe('the Videos page by the visitor’s clock (ADR 0051)', () => {
  it('says when the first video comes, and links to none before it is out', async () => {
    const html = await open(FIRST - 9 * 24 * 60 * MINUTE, FIRST - MINUTE);
    expect(cards()).toEqual([]);
    expect(next()!.dataset.episode).toBe('s1-e1');
    expect(next()!.textContent).toContain('The first video');
    expect(next()!.querySelector('time')!.dateTime).toBe(
      new Date(episodeMoment('s1-e1')!).toISOString(),
    );
    expect(host.innerHTML).not.toContain('aaaaaaaaaaa');
    // The built page has the card's room and no day: that is the visitor's to say.
    expect(html).toContain('data-waiting');
    expect(html).not.toMatch(/January|Sunday/);
    expect(next()!.dataset.waiting).toBeUndefined();
  });

  it('shows an episode that came out after the site was built, with nothing for React to mend', async () => {
    const html = await open(FIRST - 60 * MINUTE, FIRST + MINUTE);
    expect(html).not.toContain('id="s1-e1"');
    expect(cards()).toEqual(['s1-e1']);
    expect(watch('s1-e1').getAttribute('href')).toMatch(/v=aaaaaaaaaaa$/);
    expect(next()!.dataset.episode).toBe('s1-e2');
    expect(next()!.textContent).toContain('Next video');
    expect(host.innerHTML).not.toContain('bbbbbbbbbbb');
  });

  it('changes while it is open when an episode’s time comes', async () => {
    await open(FIRST + MINUTE, SECOND - 90 * MINUTE);
    expect(cards()).toEqual(['s1-e1']);
    await act(async () => vi.advanceTimersByTime(89 * MINUTE));
    expect(cards()).toEqual(['s1-e1']);
    await act(async () => vi.advanceTimersByTime(MINUTE));
    expect(cards()).toEqual(['s1-e1', 's1-e2']);
    expect(watch('s1-e2').dataset.state).toBe('ready');
    expect(next()!.dataset.episode).toBe('s1-e3');
  });

  it('looks again when a computer that slept wakes', async () => {
    await open(FIRST + MINUTE, SECOND - 90 * MINUTE);
    // Asleep: no timer ran, and the clock is another day's.
    vi.setSystemTime(SECOND + 600 * MINUTE);
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    expect(cards()).toEqual(['s1-e1', 's1-e2']);
  });

  it('says “coming soon”, no day gone by, for an episode whose video is not on the list', async () => {
    await open(SECOND, THIRD + MINUTE);
    expect(cards()).toEqual(['s1-e1', 's1-e2']);
    expect(next()!.dataset.episode).toBe('s1-e3');
    expect(next()!.querySelector('time')).toBeNull();
    expect(next()!.textContent).toContain('coming soon');
  });

  it('keeps what was out when the site was built from a clock that is behind', async () => {
    const html = await open(SECOND + MINUTE, Date.parse('2019-01-01T00:00:00Z'));
    expect(html).toContain('id="s1-e2"');
    expect(cards()).toEqual(['s1-e1', 's1-e2']);
  });

  it('is the page of another day when asked, whatever is on the list', async () => {
    window.history.replaceState(null, '', '/videos?day=2027-02-20T12:00:00Z');
    await open(FIRST - 60 * MINUTE, FIRST - MINUTE);
    expect(cards()).toHaveLength(6);
    expect(next()!.dataset.episode).toBe('s2-e1');
    // Its video is not out, so there is nothing to follow.
    expect(watch('s1-e6').dataset.state).toBe('coming');
    expect(host.querySelector('[data-testid=videos-as-on]')!.textContent).toContain('20 February');
    expect(nav()).toBe(1);
  });
});
