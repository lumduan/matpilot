import type { ReactNode } from 'react';
import type { StudioPage } from './StudioNav';

/**
 * Each page's little picture beside its name in the top bar (the maintainer's ask of 2026-12-29): a
 * square in the colour of the page's card on the home page (./home/HomeCards.tsx), so a child who cannot
 * read the word yet finds the page by its colour and picture. Drawn here, never an emoji: a system
 * without an emoji font shows a box instead. Decoration only: the word beside it is the link's name.
 */
const PICTURES: Readonly<Record<StudioPage, ReactNode>> = {
  blocks: (
    <>
      <path d="M1.5 2.5h13v4.7H8.3l-1 1.3H5l-1-1.3H1.5z" fill="#fff" />
      <path d="M1.5 8.9h1.7l1.1 1.4H8l1.1-1.4h2.4v4.6h-10z" fill="#ffc531" />
    </>
  ),
  robots: (
    <>
      <rect x="3" y="5" width="10" height="7.5" rx="2" fill="#fff" />
      <path d="M8 5V2.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="6" cy="8.5" r="1.2" fill="#b8420c" />
      <circle cx="10" cy="8.5" r="1.2" fill="#b8420c" />
    </>
  ),
  mats: (
    <>
      <rect x="1.5" y="3" width="13" height="10" rx="1.5" fill="#fff" />
      <path
        d="M4 10.5c3 0 1.5-4.5 4.5-4.5h3"
        fill="none"
        stroke="#0b7fb0"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  learn: (
    <path
      d="M5 13V2.5M5 3h7l-2 2.7 2 2.8H5"
      fill="none"
      stroke="#402b00"
      strokeWidth="2.1"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  videos: <path d="M5.5 3.5v9l7-4.5z" fill="#fff" />,
  docs: (
    <>
      <path
        d="M8 4.2C6.3 3 4 2.8 2 3v9c2-.2 4.3 0 6 1.2 1.7-1.2 4-1.4 6-1.2V3c-2-.2-4.3 0-6 1.2z"
        fill="#fff"
      />
      <path d="M8 4.2v9" stroke="#ec5a8d" strokeWidth="1.2" />
    </>
  ),
};

export function PageIcon({ page }: { page: StudioPage }) {
  return (
    <span className={`page-icon page-icon-${page}`} aria-hidden="true">
      <svg viewBox="0 0 16 16" focusable="false">
        {PICTURES[page]}
      </svg>
    </span>
  );
}
