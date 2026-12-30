// @vitest-environment jsdom
/**
 * The pages' menu on a phone (./StudioNav.tsx): choosing a page closes it. The top bar of the
 * document pages stays while the page under it changes, so a menu left open covers the new page.
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shownFrom } from '@/lib/video-programs/calendar';
import { PAGES, StudioNav, type StudioPage } from './StudioNav';

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor('en', false) };
});

// One film on the list; the clock says whether it is out.
vi.mock('@/lib/videos', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/videos')>()),
  MATPILOT_VIDEOS: [{ id: 'aaaaaaaaaaa', title: 'video.watch', episode: 's1-e1', listed: '' }],
}));

// The link as the page shows it, going nowhere: jsdom opens no pages.
vi.mock('next/link', () => ({
  default: ({
    onClick,
    children,
    ...rest
  }: {
    onClick?: () => void;
    children?: unknown;
    [name: string]: unknown;
  }) =>
    createElement(
      'a',
      {
        ...rest,
        onClick: (event: Event) => {
          event.preventDefault();
          onClick?.();
        },
      },
      children as string,
    ),
}));

let root: Root;
let host: HTMLDivElement;

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  vi.useFakeTimers({ toFake: ['Date'] });
});

async function draw(current: StudioPage | null, now: number) {
  vi.setSystemTime(now);
  await act(async () => root.render(createElement(StudioNav, { current })));
}

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const FIRST = shownFrom('s1-e1');
const names = (where: string) =>
  [...host.querySelectorAll<HTMLElement>(`${where} a`)].map((a) => a.dataset.testid!.slice(4));

describe('the pages’ menu on a phone', () => {
  it('closes when a page is chosen in it', async () => {
    await draw(null, FIRST);
    const menu = host.querySelector('details')!;
    expect(names('details')).toEqual(PAGES.map((page) => page.id));
    for (const link of menu.querySelectorAll<HTMLElement>('a')) {
      menu.open = true;
      await act(async () => link.click());
      expect(menu.open, link.dataset.testid).toBe(false);
    }
  });
});

describe('Videos among the pages (ADR 0051 D8)', () => {
  const five = PAGES.map((page) => page.id).filter((id) => id !== 'videos');

  it('is nowhere before the first film is out, but on its own page', async () => {
    await draw('learn', FIRST - 1);
    expect(names('.studio-nav')).toEqual(five);
    expect(names('details')).toEqual(five);
    await draw('videos', FIRST - 1);
    expect(names('.studio-nav')).toEqual([...five, 'videos']);
  });

  it('comes last, and not into the bar of an editor, only into its menu', async () => {
    for (const page of ['learn', 'docs', null] as const) {
      await draw(page, FIRST);
      expect(names('.studio-nav')).toEqual([...five, 'videos']);
    }
    for (const page of ['blocks', 'robots', 'mats'] as const) {
      await draw(page, FIRST);
      expect(names('.studio-nav'), page).toEqual(five);
      expect(names('details'), page).toEqual([...five, 'videos']);
    }
  });
});
