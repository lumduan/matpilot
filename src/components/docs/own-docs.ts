/**
 * The Docs' pages in a language other than English, by address: each page is loaded only when that
 * language is shown (./DocsMain.tsx), or when the Docs search reads the Docs in it (./OwnSearch.tsx).
 * A page not listed stays English.
 */
import type { ComponentType } from 'react';
import type { DocHref } from './pages';

export type OwnDocs = Partial<Record<DocHref, () => Promise<{ default: ComponentType }>>>;
