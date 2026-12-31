// @vitest-environment jsdom
/**
 * The pages' menu on a phone (./StudioNav.tsx): choosing a page closes it. The top bar of the
 * document pages stays while the page under it changes, so a menu left open covers the new page.
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGES, StudioNav, type StudioPage } from './StudioNav';

/** Whether a film is out (ADR 0051). */
const films = vi.hoisted(() => ({ out: true }));
vi.mock('@/lib/video-programs/out', () => ({
  get VIDEOS_OUT() {
    return films.out;
  },
}));

vi.mock('@/hooks/useLocale', async () => {
  const { wordsFor } = await import('@/lib/i18n/words');
  return { useWords: () => wordsFor('en', false) };
});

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
});

async function draw(current: StudioPage | null, out: boolean) {
  films.out = out;
  await act(async () => root.render(createElement(StudioNav, { current })));
}

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const names = (where: string) =>
  [...host.querySelectorAll<HTMLElement>(`${where} a`)].map((a) => a.dataset.testid!.slice(4));

describe('the pages’ menu on a phone', () => {
  it('closes when a page is chosen in it', async () => {
    await draw(null, true);
    const menu = host.querySelector('details')!;
    expect(names('details')).toEqual(PAGES.map((page) => page.id));
    for (const link of menu.querySelectorAll<HTMLElement>('a')) {
      menu.open = true;
      await act(async () => link.click());
      expect(menu.open, link.dataset.testid).toBe(false);
    }
  });
});

describe('Videos among the pages (ADR 0051 D6)', () => {
  const five = PAGES.map((page) => page.id).filter((id) => id !== 'videos');

  it('is nowhere before the first film is out, but on its own page', async () => {
    await draw('learn', false);
    expect(names('.studio-nav')).toEqual(five);
    expect(names('details')).toEqual(five);
    await draw('videos', false);
    expect(names('.studio-nav')).toEqual([...five, 'videos']);
  });

  it('comes last, and not into the bar of an editor, only into its menu', async () => {
    for (const page of ['learn', 'docs', null] as const) {
      await draw(page, true);
      expect(names('.studio-nav')).toEqual([...five, 'videos']);
    }
    for (const page of ['blocks', 'robots', 'mats'] as const) {
      await draw(page, true);
      expect(names('.studio-nav'), page).toEqual(five);
      expect(names('details'), page).toEqual([...five, 'videos']);
    }
  });
});
