'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import type { GeneratedProgram } from '@/lib/blocks/generator';
import { blockOfLine, linesOfBlock, type BlockRanges } from '@/lib/blocks/block-lines';
import type { BlockLink, SelectedBlock } from '@/lib/blocks/block-link';
import { CodeNames } from './CodeNames';
import { CodeView } from './CodeView';

/** The height of a line and where the first starts, as drawn. */
function linesDrawn(view: HTMLElement): { readonly top: number; readonly height: number } {
  const first = view.querySelector('.code-gutter span')!.getBoundingClientRect();
  return { top: first.top, height: first.height };
}

/** Scrolls the view, and nothing else, so that these lines show; not when they already do. */
function showLines(view: HTMLElement, from: number, to: number, smooth = true): void {
  const { top, height } = linesDrawn(view);
  const box = view.getBoundingClientRect();
  const start = top + (from - 1) * height;
  const end = top + to * height;
  const taller = end - start > view.clientHeight - 2 * height;
  const above = start < box.top;
  const below = taller
    ? start > box.top + view.clientHeight / 2
    : end > box.top + view.clientHeight;
  if (!above && !below) return;
  // A line of room, so it is seen that there is more above or below.
  const by =
    above || taller ? start - height - box.top : end + height - box.top - view.clientHeight;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  view.scrollBy({ top: by, behavior: smooth && !still ? 'smooth' : 'auto' });
}

/**
 * The read-only Python beside its blocks (ADR 0045): the lines the selected block made are marked
 * and come into view, and a line pressed selects its block. With the keyboard, ↑ and ↓ go through
 * the lines, each marking its block's, and Enter goes to that block. It says nothing in words, and
 * nothing happens for a line no one block makes, or while `link` is null (stepping, Debug).
 *
 * Above it, the child's own names for the Python's that do not show them (./CodeNames.tsx).
 *
 * Only this part of the page is drawn again when another block is selected.
 */
export function BlockCode({
  link,
  program,
  file,
  onBlock,
  ...code
}: Omit<ComponentProps<typeof CodeView>, 'band' | 'at' | 'view' | 'viewRef'> & {
  link: BlockLink | null;
  /** The program shown: a new one at each change of the blocks. */
  program: GeneratedProgram | null;
  /** The file shown, as the program names it. */
  file: string;
  /** Called with the tab of a block chosen from its line, before that tab opens. */
  onBlock?: (tabId: string) => void;
}) {
  const viewRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<SelectedBlock | null>(null);
  /** The line the keyboard is on, while the focus is here. */
  const [at, setAt] = useState<number | null>(null);
  /** The block chosen here, whose lines are in view already. */
  const chosenHere = useRef('');
  /** A block chosen while the blocks are hidden (the Python fills the window), to select after. */
  const later = useRef<BlockRanges | null>(null);

  useEffect(() => link?.onSelect(setSelected), [link]);

  // Worked out once for each program, and only for a block to mark.
  const shown = useMemo(() => {
    if (!link || !program || (at === null && !selected)) return null;
    const lines = link.lines();
    if (lines?.files.find((each) => each.name === file)?.code !== code.code) return null;
    const block =
      at === null
        ? selected && linesOfBlock(lines, selected.tabId, selected.blockIds)
        : blockOfLine(lines, file, at);
    return block && block.file === file ? { block, colour: link.colour(block) } : null;
  }, [link, program, selected, at, file, code.code]);

  // The block whose lines are marked has a thin outline when it is not the focused one.
  useEffect(() => {
    if (!link) return;
    link.outline(shown?.block ?? null);
    return () => link.outline(null);
  }, [link, shown]);

  const first = shown?.block.ranges[0];
  const from = first?.from ?? 0;
  const to = first?.to ?? 0;
  const blockId = shown?.block.blockId ?? '';
  useEffect(() => {
    if (from === 0 || at !== null || !viewRef.current) return;
    if (chosenHere.current === blockId) return;
    chosenHere.current = '';
    showLines(viewRef.current, from, to);
  }, [from, to, blockId, at]);

  // The blocks are seen again: the block chosen while they were hidden is selected.
  useEffect(
    () => () => {
      if (later.current) link?.select(later.current);
      later.current = null;
    },
    [link],
  );

  const choose = useCallback(
    (line: number) => {
      const lines = link?.lines();
      const block = lines && blockOfLine(lines, file, line);
      if (!link || !block) return;
      chosenHere.current = block.blockId;
      setAt(null);
      onBlock?.(block.tabId);
      if (!link.select(block)) later.current = block;
      setSelected({ tabId: block.tabId, blockIds: [block.blockId] });
    },
    [link, file, onBlock],
  );

  const lineAt = (event: MouseEvent) => {
    const { top, height } = linesDrawn(event.currentTarget as HTMLElement);
    return Math.floor((event.clientY - top) / height) + 1;
  };

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    // A second press selects a word, to copy: the focus goes back to the Python.
    if (event.detail > 1) {
      viewRef.current?.querySelector<HTMLElement>('.code-text')?.focus({ preventScroll: true });
      return;
    }
    if (window.getSelection()?.isCollapsed === false) return;
    choose(lineAt(event));
  };

  // A hand over a line that has a block. On the element itself: nothing is drawn again for it.
  const onMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const lines = event.buttons === 0 ? link?.lines() : null;
    const has = lines ? blockOfLine(lines, file, lineAt(event)) !== null : false;
    event.currentTarget.style.cursor = has ? 'pointer' : '';
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const view = event.currentTarget;
    if (event.key === 'Enter' && at !== null) {
      event.preventDefault();
      choose(at);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const { top, height } = linesDrawn(view);
    const box = view.getBoundingClientRect();
    const last = view.querySelectorAll('.code-gutter span').length;
    const seen = (line: number) =>
      top + (line - 1) * height >= box.top - height && top + line * height <= box.bottom + height;
    const start = at ?? (from > 0 ? from : null);
    // From the marked lines, or from the top of what is seen when those were scrolled away.
    const next =
      start === null || !seen(start)
        ? Math.ceil((box.top - top) / height) + 1
        : at === null
          ? start
          : start + (event.key === 'ArrowDown' ? 1 : -1);
    const line = Math.min(Math.max(next, 1), last);
    setAt(line);
    showLines(view, line, line, false);
  };

  return (
    <>
      <CodeNames names={program?.names.get(file)} />
      <CodeView
        {...code}
        band={shown ? { ranges: shown.block.ranges, colour: shown.colour } : null}
        at={at}
        viewRef={viewRef}
        view={link ? { onClick, onMouseMove, onKeyDown, onBlur: () => setAt(null) } : undefined}
      />
    </>
  );
}
