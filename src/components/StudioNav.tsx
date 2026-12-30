'use client';

import { PageLink as Link } from '@/components/PageLink';
import { useEffect, useRef, type ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import { useVideoClock } from '@/hooks/useVideoClock';
import type { WordKey } from '@/lib/i18n/words';
import { PROJECT_NAME, PROJECT_STATUS } from '@/lib/project';
import { anyEpisodeOut } from '@/lib/video-programs/out';
import { PageIcon } from './PageIcon';
import { OfflineButton } from './offline/OfflineButton';
import { SoundMenu } from './SoundMenu';
import { ThemeMenu } from './ThemeMenu';

/**
 * The full-window pages (ADR 0016, D1), and the Docs, which explain them. Videos comes last: it
 * appears by itself on the first film's day (ADR 0051 D8), and no other name moves for it.
 */
export const PAGES = [
  { id: 'blocks', href: '/blocks', label: 'Blocks' },
  { id: 'robots', href: '/robot', label: 'Robots' },
  { id: 'mats', href: '/mats', label: 'Mats' },
  { id: 'learn', href: '/learn', label: 'Learn' },
  { id: 'docs', href: '/docs', label: 'Docs' },
  { id: 'videos', href: '/videos', label: 'Videos' },
] as const;

export type StudioPage = (typeof PAGES)[number]['id'];

/** The editors fill their bars with buttons: a sixth name costs them a row (ADR 0051 D8). */
const NO_ROOM: readonly (StudioPage | null)[] = ['blocks', 'robots', 'mats'];

/** Each page's name in the language shown (ADR 0029). */
const PAGE_WORDS: Readonly<Record<StudioPage, WordKey>> = {
  blocks: 'nav.blocks',
  robots: 'nav.robots',
  mats: 'nav.mats',
  learn: 'nav.learn',
  videos: 'nav.videos',
  docs: 'nav.docs',
};

/**
 * The left of every page's top bar, the same on every page so the pages' links never move: the
 * name (back home), the pages, the project's status, MatPilot on this device (install it, keep
 * it for use without the internet, a new version: ADR 0024), the sounds, light or dark, then
 * anything of the page's own.
 */
export function StudioBrand({
  current,
  heading = true,
  ahead = true,
  children,
}: {
  current: StudioPage | null;
  /** Whether the page's name is its heading (a document page has a heading of its own). */
  heading?: boolean;
  /** Whether the pages it links to are fetched ahead: not while this one still needs its own files. */
  ahead?: boolean;
  children?: ReactNode;
}) {
  const words = useWords();
  return (
    <div className="studio-brand">
      <Link
        href="/"
        className="studio-home"
        title={words('nav.home', { name: PROJECT_NAME })}
        prefetch={ahead ? null : false}
      >
        {PROJECT_NAME}
      </Link>
      <StudioNav current={current} heading={heading} ahead={ahead} />
      <span className="status-pill">{PROJECT_STATUS}</span>
      <OfflineButton />
      <SoundMenu />
      <ThemeMenu />
      {children}
    </div>
  );
}

/**
 * The pages in the top bar, each with its little picture (./PageIcon.tsx) before its name: links
 * side by side on a wide screen, a small menu on a phone. The
 * page's own name is its heading for screen readers, unless the page has one of its own.
 */
export function StudioNav({
  current,
  heading = true,
  ahead = true,
}: {
  current: StudioPage | null;
  heading?: boolean;
  ahead?: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const words = useWords();
  const label = current ? words(PAGE_WORDS[current]) : words('nav.pages');
  // Close the phone menu when a click lands outside it.
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const element = menu.current;
      if (element?.open && !element.contains(event.target as Node)) element.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  // And when a page is chosen in it: the top bar stays as the page under it changes (home to the
  // Docs), so the menu stayed open over the new page's search box (2026-12-26).
  const chosen = () => {
    if (menu.current) menu.current.open = false;
  };
  // Videos is linked once an episode is out (ADR 0044 D6); until then only its own page names it.
  // The menu on a phone has room for it on every page, the bar not on every one.
  const videos = anyEpisodeOut(useVideoClock()) || current === 'videos';
  const shown = PAGES.filter((page) => page.id !== 'videos' || videos);
  const link = (page: (typeof PAGES)[number]) => (
    <Link
      key={page.id}
      href={page.href}
      onClick={chosen}
      prefetch={ahead ? null : false}
      className="studio-nav-link"
      aria-current={page.id === current ? 'page' : undefined}
      data-testid={`nav-${page.id}`}
    >
      <PageIcon page={page.id} />
      {words(PAGE_WORDS[page.id])}
    </Link>
  );
  return (
    <>
      {heading && <h1 className="visually-hidden">{label}</h1>}
      <nav className="studio-nav" aria-label={words('nav.pages')}>
        {shown.filter(({ id }) => id !== 'videos' || !NO_ROOM.includes(current)).map(link)}
      </nav>
      <details className="studio-nav-menu" ref={menu}>
        <summary aria-label={words('nav.menu', { page: label })}>{label}</summary>
        <nav aria-label={words('nav.pages')}>{shown.map(link)}</nav>
      </details>
    </>
  );
}
