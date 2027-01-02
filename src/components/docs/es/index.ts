/**
 * The Docs in Spanish (ADR 0061 D3, step 2), as ../th/index.ts has them in Thai: each page is the
 * English page's twin, with the same headings and ids, pictures and marks, and links, and names the
 * English it was translated from with a fingerprint (../twins.test.ts checks). The words follow
 * docs/translation/spanish.md.
 */
import type { OwnDocs } from '../own-docs';

export const SPANISH_DOCS: OwnDocs = {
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
