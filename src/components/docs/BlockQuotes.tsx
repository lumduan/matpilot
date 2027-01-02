'use client';

import {
  Fragment,
  cloneElement,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useLocale } from '@/hooks/useLocale';
import { withEnglishBlocks } from '@/lib/i18n/block-quotes';
import type { Locale } from '@/lib/i18n/locales';

/**
 * The Thai and Spanish Docs (./th/, ./es/) name the blocks as the blocks read (the maintainer's ask
 * of 2026-12-14; ADR 0029 D5 step 3 as amended; src/lib/i18n/block-words.ts): in those languages the
 * blocks start in English, and the button beside them shows their words in the page's language. The
 * pages are written with the blocks' own words there; while the blocks are English, they read as the English
 * blocks do, as they did before the blocks were translated (#240):
 *
 * - `<BlockQuotes>` around a page's (or a shared part's) words puts every quoted block (“…”) in
 *   English, through src/lib/i18n/block-quotes.ts: in the words themselves and in every string a
 *   prop holds (a picture's alt, its marks' labels). A component draws its own words, so each one
 *   with quotes has its own `<BlockQuotes>`.
 * - `<Bk en="…">` is a block's or a category's name in bold, `<Bw en="…">` one in plain words:
 *   their children while the blocks are in the page's language, else `en`.
 * - `useByBlocks()` picks one of two strings, for a prop that must be one (a picture's alt).
 *
 * With the blocks in the page's language, each of these draws exactly what it holds.
 */

/** True when the blocks speak the page's language: the choice made with the button beside them. */
export const useBlocksTranslated = (): boolean => useLocale().translated;

/** `byBlocks(en, own)`: `own` while the blocks are in the page's language, else `en`. */
export function useByBlocks(): (en: string, own: string) => string {
  const translated = useBlocksTranslated();
  return (en, own) => (translated ? own : en);
}

/** Text as React draws it beside other text. */
const isText = (value: unknown): value is string | number =>
  typeof value === 'string' || typeof value === 'number';

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value) as unknown;
  return prototype === Object.prototype || prototype === null;
}

/** Props that hold no words to show. */
const SKIPPED = new Set(['children', 'ref', 'dangerouslySetInnerHTML']);

/** A prop's value with its quoted blocks in English: a string, or the strings in it. */
function mapValue(locale: Locale, value: unknown): unknown {
  if (typeof value === 'string') return withEnglishBlocks(locale, value);
  if (isValidElement(value)) return mapElement(locale, value);
  if (Array.isArray(value)) {
    const mapped = value.map((item) => mapValue(locale, item));
    return mapped.some((item, index) => item !== value[index]) ? mapped : value;
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    const mapped = entries.map(([name, item]) => [name, mapValue(locale, item)] as const);
    return mapped.some(([, item], index) => item !== entries[index]![1])
      ? Object.fromEntries(mapped)
      : value;
  }
  return value;
}

/**
 * Children with their quoted blocks in English. Text beside a `{value}` is read as one text, so a
 * quote with a value in it (“… นาน {WALL_SECONDS_DEFAULT} วินาที”) is found; it stays in pieces
 * when it has no block to change.
 */
function mapChildren(locale: Locale, children: unknown): unknown {
  if (!Array.isArray(children)) return mapValue(locale, children);
  const out: unknown[] = [];
  let changed = false;
  for (let start = 0; start < children.length;) {
    if (!isText(children[start])) {
      const item = children[start] as unknown;
      const mapped = Array.isArray(item) ? mapChildren(locale, item) : mapValue(locale, item);
      changed ||= mapped !== item;
      out.push(mapped);
      start += 1;
      continue;
    }
    let end = start;
    while (end < children.length && isText(children[end])) end += 1;
    const run = children.slice(start, end) as (string | number)[];
    const text = run.join('');
    const mapped = withEnglishBlocks(locale, text);
    if (mapped === text) out.push(...run);
    else {
      out.push(mapped);
      changed = true;
    }
    start = end;
  }
  return changed ? out : children;
}

/** An element, cloned (with its key) only when a word in it changed. */
function mapElement(locale: Locale, element: ReactElement): ReactElement {
  const props = element.props as Readonly<Record<string, unknown>>;
  const changedProps: Record<string, unknown> = {};
  let changed = false;
  for (const [name, value] of Object.entries(props)) {
    if (SKIPPED.has(name)) continue;
    const mapped = mapValue(locale, value);
    if (mapped !== value) {
      changedProps[name] = mapped;
      changed = true;
    }
  }
  const children = mapChildren(locale, props.children);
  if (children !== props.children) {
    // Handed over one by one, as JSX hands its children, so React keeps their keys as they were.
    return Array.isArray(children)
      ? cloneElement(element, changedProps, ...(children as ReactNode[]))
      : cloneElement(element, changedProps, children as ReactNode);
  }
  return changed ? cloneElement(element, changedProps) : element;
}

/** Words (a React tree) in a language, with each quoted block as the English blocks read. */
export const englishBlocks = (locale: Locale, node: ReactNode): ReactNode =>
  mapChildren(locale, node) as ReactNode;

/** Words whose quoted blocks read as the blocks do: in the page's language, or (until translated) in English. */
export function BlockQuotes({ children }: { readonly children: ReactNode }) {
  const { locale, translated } = useLocale();
  const shown = translated ? children : englishBlocks(locale, children);
  // A page's words are its children one by one, as JSX gave them, not a list that needs keys.
  return createElement(Fragment, null, ...(Array.isArray(shown) ? shown : [shown]));
}

/**
 * A block's or a category's name in bold: `children` while the blocks are in the page's language, else `en`.
 * `spaced` puts a space before the English, as after หมวด, which takes none before a Thai name:
 * หมวด<Bk en="Control" spaced>ควบคุม</Bk> is "หมวด Control", or "หมวดควบคุม".
 */
export function Bk({
  en,
  spaced = false,
  children,
}: {
  readonly en: string;
  readonly spaced?: boolean;
  readonly children: ReactNode;
}) {
  const translated = useBlocksTranslated();
  if (translated) return <strong>{children}</strong>;
  return (
    <>
      {spaced && ' '}
      <strong>{en}</strong>
    </>
  );
}

/**
 * A block's or a category's name in plain words: `children` while the blocks are in the page's language, else `en`,
 * after a space when `spaced` (as `Bk`).
 */
export function Bw({
  en,
  spaced = false,
  children,
}: {
  readonly en: string;
  readonly spaced?: boolean;
  readonly children: ReactNode;
}) {
  const translated = useBlocksTranslated();
  return <>{translated ? children : spaced ? ` ${en}` : en}</>;
}
