/**
 * The blocks' side of "a block and its Python" (ADR 0045): which block is selected, for the page
 * to mark its lines; and selecting the block of a line someone pressed. The Python's side is
 * ../../components/blocks/BlockCode.tsx, and which lines are whose ./block-lines.ts.
 *
 * In Blockly 13 the selected block is the focused one (`core/common.ts` `setSelected`,
 * `core/block_svg.ts` `onNodeFocus`), so it is let go when the focus leaves the blocks, as when a
 * child scrolls the Python with the keyboard. Its lines stay marked then, until another block is
 * selected or the empty workspace pressed, and the block keeps a thin outline so both are seen.
 *
 * Nothing here changes the program: Blockly's `selected` event is a UI event, which the editor
 * neither saves nor makes a sound for, and which Undo does not keep. Browser-only.
 */
import * as Blockly from 'blockly/core';
import type { BlockLines, BlockPlace } from './block-lines';

/** The selected block, as the Python needs it. */
export interface SelectedBlock {
  readonly tabId: string;
  /** The block itself, then those it sits in as a value, up to the statement block they are in. */
  readonly blockIds: readonly string[];
}

export interface BlockLink {
  /** Whose lines are whose in the program last made; null when that is not known. */
  lines(): BlockLines | null;
  /** Calls with the selected block, now and at each change; the function returned stops it. */
  onSelect(listener: (selected: SelectedBlock | null) => void): () => void;
  /**
   * Selects a block and brings it into view, clear of `cover` (a pane that may lie over the
   * blocks). False when it cannot be: the blocks are hidden, or the block is gone.
   */
  select(place: BlockPlace, cover?: DOMRect): boolean;
  /** Draws the thin outline round the block whose lines are marked, and no other. */
  outline(place: BlockPlace | null): void;
  /** A block's colour, `#rrggbb`, for its lines' mark; null when it is not there. */
  colour(place: BlockPlace): string | null;
}

interface LinkedTab {
  readonly id: string;
  readonly workspace: Blockly.WorkspaceSvg;
}

interface LinkOptions {
  readonly host: HTMLElement;
  readonly tabs: () => readonly LinkedTab[];
  readonly selectTab: (id: string) => void;
  readonly lines: () => BlockLines | null;
}

const OUTLINE = 'mp-python-block';

/** Space kept between a block and the edge of what is seen, in pixels. */
const EDGE = 12;

/** The block a focused thing belongs to: itself, or that of a field, an icon or a connection. */
function blockOfNode(node: Blockly.IFocusableNode): Blockly.Block | null {
  if (node instanceof Blockly.Block) return node;
  const { getSourceBlock } = node as { getSourceBlock?: () => Blockly.Block | null };
  return typeof getSourceBlock === 'function' ? getSourceBlock.call(node) : null;
}

export function createBlockLink({ host, tabs, selectTab, lines }: LinkOptions): BlockLink & {
  /** Hears Blockly's `selected` events of a tab's workspace. */
  readonly watch: (workspace: Blockly.WorkspaceSvg) => void;
  /** After the blocks changed: the outline again, on a block that Undo or a language made anew. */
  readonly refresh: () => void;
  readonly dispose: () => void;
} {
  const listeners = new Set<(selected: SelectedBlock | null) => void>();
  let selected: SelectedBlock | null = null;
  let outlined: Blockly.BlockSvg | null = null;
  let outlinedPlace: BlockPlace | null = null;

  const find = (place: BlockPlace) =>
    (tabs()
      .find((tab) => tab.id === place.tabId)
      ?.workspace.getBlockById(place.blockId) as Blockly.BlockSvg | null | undefined) ?? null;

  /** The selected block now; `undefined` when the focus is elsewhere, which changes nothing. */
  const now = (): SelectedBlock | null | undefined => {
    const node = Blockly.getFocusManager().getFocusedNode();
    if (!node) return undefined;
    // The empty workspace: nothing is selected.
    if (tabs().some((tab) => (node as unknown) === tab.workspace)) return null;
    let block = blockOfNode(node);
    const tab = block && tabs().find((each) => each.workspace === block!.workspace);
    // The toolbox, or one of its blocks.
    if (!block || !tab) return undefined;
    const blockIds = [block.id];
    while (block.outputConnection && block.getParent()) {
      block = block.getParent()!;
      blockIds.push(block.id);
    }
    return { tabId: tab.id, blockIds };
  };

  const outline = (place: BlockPlace | null) => {
    outlinedPlace = place;
    const block = place && find(place);
    if (block === outlined) return;
    outlined?.removeClass(OUTLINE);
    outlined = block;
    block?.addClass(OUTLINE);
  };

  // Once a frame at most: a press lets one block go and takes another.
  let frame = 0;
  const report = () => {
    if (frame || listeners.size === 0) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const next = now();
      if (next === undefined || JSON.stringify(next) === JSON.stringify(selected)) return;
      selected = next;
      for (const listener of listeners) listener(selected);
    });
  };
  // A field of a block takes the focus without a `selected` event.
  host.addEventListener('focusin', report);

  return {
    lines,
    onSelect(listener) {
      listeners.add(listener);
      const current = now();
      if (current !== undefined) selected = current;
      listener(selected);
      return () => void listeners.delete(listener);
    },
    select(place, cover) {
      const block = find(place);
      if (!block || host.inert || block.workspace.isReadOnly()) return false;
      selectTab(place.tabId);
      const { workspace } = block;
      workspace.scrollBoundsIntoView(block.getBoundingRectangleWithoutChildren());
      Blockly.common.setSelected(block);
      // On a narrow screen the Python lies over the lower part of the blocks.
      const view = host.getBoundingClientRect();
      if (cover && cover.top > view.top && cover.top < view.bottom && cover.left < view.right) {
        const box = block.getBoundingRectangleWithoutChildren();
        const at = (y: number) =>
          Blockly.utils.svgMath.wsToScreenCoordinates(
            workspace,
            new Blockly.utils.Coordinate(box.left, y),
          ).y;
        const under = at(box.bottom) + EDGE - cover.top;
        const room = at(box.top) - EDGE - view.top;
        const up = Math.min(under, room);
        if (up > 0) workspace.scroll(workspace.scrollX, workspace.scrollY - up);
      }
      return true;
    },
    outline,
    refresh: () => outline(outlinedPlace),
    colour(place) {
      const colour = find(place)?.getColour() ?? '';
      return /^#[0-9a-f]{6}$/i.test(colour) ? colour : null;
    },
    watch(workspace) {
      workspace.addChangeListener((event) => {
        if (event.type === Blockly.Events.SELECTED) report();
      });
    },
    dispose() {
      cancelAnimationFrame(frame);
      host.removeEventListener('focusin', report);
      listeners.clear();
      outlined = null;
    },
  };
}
