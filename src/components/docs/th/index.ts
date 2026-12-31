/**
 * The Docs in Thai (ADR 0029, step 4). Each page here is the English page's Thai twin, with the
 * same headings and ids, pictures and marks, and links (./th.test.ts checks), and names the English
 * it was translated from with a fingerprint: change the English, and the test fails until the Thai
 * says the same again. The words follow docs/translation/thai.md.
 *
 * A page is loaded only when Thai is shown (../DocsMain.tsx), or when the Docs search reads the
 * Docs in Thai (../ThaiSearch.tsx). A page not listed here stays English in Thai.
 */
import type { ComponentType } from 'react';
import type { DocHref } from '../pages';

type ThaiPage = () => Promise<{ default: ComponentType }>;

export const THAI_DOCS: Partial<Record<DocHref, ThaiPage>> = {
  '/docs': () => import('./start'),
  '/docs/get-started': () => import('./get-started'),
  '/docs/learn': () => import('./learn'),
  '/docs/blocks': () => import('./blocks'),
  '/docs/every-block': () => import('./every-block'),
  '/docs/robots': () => import('./robots'),
  '/docs/mats': () => import('./mats'),
  '/docs/lines-and-walls': () => import('./lines-and-walls'),
  '/docs/teaching': () => import('./teaching'),
  '/docs/teaching/units': () => import('./units'),
  '/docs/grown-ups': () => import('./grown-ups'),
  '/docs/privacy': () => import('./privacy'),
  '/docs/credits': () => import('./credits'),
};
