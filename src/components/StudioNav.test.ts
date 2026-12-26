// @vitest-environment jsdom
/**
 * The pages' menu on a phone (./StudioNav.tsx): choosing a page closes it. The top bar of the
 * document pages stays while the page under it changes, so a menu left open covers the new page.
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VIDEOS_OUT } from '@/lib/video-programs/out';
import { PAGES, StudioNav } from './StudioNav';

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
  await act(async () => root.render(createElement(StudioNav, { current: null })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe('the pages’ menu on a phone', () => {
  it('closes when a page is chosen in it', async () => {
    const menu = host.querySelector('details')!;
    const links = [...menu.querySelectorAll<HTMLElement>('a')];
    // Every page but Videos, which is linked once an episode is out (ADR 0044 D6).
    const shown = PAGES.filter((page) => page.id !== 'videos' || VIDEOS_OUT);
    expect(links.map((link) => link.dataset.testid)).toEqual(shown.map((page) => `nav-${page.id}`));
    for (const link of links) {
      menu.open = true;
      await act(async () => link.click());
      expect(menu.open, link.dataset.testid).toBe(false);
    }
  });
});
