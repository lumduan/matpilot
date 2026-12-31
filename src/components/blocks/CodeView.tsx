'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type Ref,
} from 'react';
import { useWords } from '@/hooks/useLocale';
import type { LineRange } from '@/lib/blocks/block-lines';
import type { TokenKind } from '@/lib/blocks/python-colors';

/** Lines to mark as one block's (ADR 0045): BlockCode works them out. */
export interface CodeBand {
  readonly ranges: readonly LineRange[];
  /** The block's own colour, `#rrggbb`. */
  readonly colour: string | null;
}

type Pieces = readonly { readonly text: string; readonly kind: TokenKind | null }[];

/**
 * Brings a line to the middle of its view, and as much to the side as it must. The view alone moves:
 * the element's own scrollIntoView moves the page as well, and in a low window it went down off the
 * robot at every step of a run.
 */
function showLine(line: HTMLElement | null): void {
  const view = line?.closest<HTMLElement>('.code-view');
  if (!line || !view) return;
  const box = view.getBoundingClientRect();
  const at = line.getBoundingClientRect();
  // The line numbers stay over the left edge.
  const covered = parseFloat(getComputedStyle(view).scrollPaddingLeft) || 0;
  const start = at.left - box.left - covered;
  const end = at.right - box.left - view.clientWidth;
  view.scrollBy({
    top: at.top + at.height / 2 - box.top - view.clientHeight / 2,
    left: start < 0 || at.width > view.clientWidth - covered ? start : Math.max(0, end),
    // Smooth, unless the reader asked for less motion.
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
}

/**
 * Read-only Python with line numbers, in VS Code-like colours (src/lib/blocks/python-colors.ts,
 * loaded after the page so the plain text shows first); the line of a compile error is marked, and
 * so is a line the AI helper points at (`mark`), which is scrolled into view. `band` marks the
 * lines of the selected block, with a bar at the left edge, and `at` the line the keyboard is on.
 */
export function CodeView({
  code,
  errorLine,
  mark = null,
  label,
  band = null,
  at = null,
  view,
  viewRef,
}: {
  code: string;
  errorLine: number | null;
  /** A line to show; `at` changes each time it is asked for, so the same line scrolls again. */
  mark?: { readonly line: number; readonly at: number } | null;
  /** What the code is, for a screen reader: by default, the Python made from the blocks. */
  label?: string;
  band?: CodeBand | null;
  at?: number | null;
  /** Handlers for the whole view. */
  view?: HTMLAttributes<HTMLDivElement>;
  viewRef?: Ref<HTMLDivElement>;
}) {
  const words = useWords();
  const markRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (mark) showLine(markRef.current);
  }, [mark]);
  const [coloured, setColoured] = useState<{
    readonly code: string;
    readonly pieces: Pieces;
  } | null>(null);
  useEffect(() => {
    let current = true;
    import('@/lib/blocks/python-colors').then(
      ({ colouredPieces }) => {
        if (current) setColoured({ code, pieces: colouredPieces(code) });
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [code]);
  const pieces = coloured?.code === code ? coloured.pieces : null;
  const lines = code === '' ? [''] : code.replace(/\n$/, '').split('\n');
  const inBand = (line: number) =>
    band?.ranges.some(({ from, to }) => from <= line && line <= to) ?? false;
  const gutterClass = (line: number) =>
    [
      line === errorLine ? 'code-gutter-error' : line === mark?.line ? 'code-gutter-mark' : '',
      inBand(line) ? 'code-gutter-band' : '',
      line === at ? 'code-gutter-at' : '',
    ]
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div
      className="code-view"
      data-testid="python-code"
      ref={viewRef}
      style={band?.colour ? ({ '--band': band.colour } as CSSProperties) : undefined}
      {...view}
    >
      <pre className="code-gutter" aria-hidden="true">
        {lines.map((_, i) => (
          <span key={i} className={gutterClass(i + 1)}>
            {i + 1}
            {'\n'}
          </span>
        ))}
      </pre>
      <pre className="code-text" tabIndex={0} aria-label={label ?? words('code.fromBlocks')}>
        {band?.ranges.map(({ from, to }) => (
          <span
            key={from}
            className="code-band"
            style={{
              top: `calc(0.6rem + ${from - 1} * 1lh)`,
              height: `calc(${to - from + 1} * 1lh)`,
            }}
            data-testid="code-band"
            data-from={from}
            data-to={to}
            aria-hidden="true"
          />
        ))}
        {mark && mark.line <= lines.length && (
          <span
            key={mark.at}
            ref={markRef}
            className="code-mark"
            style={{ top: `calc(0.6rem + ${mark.line - 1} * 1lh)` }}
            data-testid="code-mark"
            aria-hidden="true"
          />
        )}
        {pieces
          ? pieces.map((piece, i) =>
              piece.kind ? (
                <span key={i} className={`py-${piece.kind}`}>
                  {piece.text}
                </span>
              ) : (
                piece.text
              ),
            )
          : code}
      </pre>
    </div>
  );
}
