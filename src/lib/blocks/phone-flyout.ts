import * as Blockly from 'blockly/core';

/**
 * The blocks a category opens on a phone, in columns (proposed 2026-12-30). The categories are above
 * the program there, and Blockly lays all of a category in one row, its hints in the row too: at 390
 * wide, ten categories of nineteen opened with a long sentence and not one whole block. Here a hint
 * stands above its own blocks, and blocks that are low stand under one another.
 */

export interface FlyoutPart {
  readonly kind: 'block' | 'label' | 'gap';
  readonly width: number;
  readonly height: number;
}

export interface Place {
  readonly x: number;
  readonly y: number;
}

/** Between two blocks of a column, between two columns, and under a hint, in workspace units. */
const BETWEEN = 14;
const COLUMN_GAP = 24;
const UNDER_LABEL = 10;

/**
 * Where each part goes, from (0, 0): a hint, then its blocks in columns no higher than `height`,
 * then the next hint to the right of them. A block higher than that has a column of its own.
 */
export function inColumns(parts: readonly FlyoutPart[], height: number): Place[] {
  /** Where the group of blocks begins, how far right it reaches, and the height of its hints. */
  let left = 0;
  let right = 0;
  let top = 0;
  let hasBlocks = false;
  /** The column being filled: its left side, its widest block and where the next one goes. */
  let x = 0;
  let widest = 0;
  let y = 0;
  return parts.map((part) => {
    if (part.kind === 'gap') return { x, y };
    if (part.kind === 'label') {
      if (hasBlocks) {
        left = right + COLUMN_GAP;
        top = 0;
        hasBlocks = false;
      }
      const place = { x: left, y: top };
      right = Math.max(right, left + part.width);
      top += part.height + UNDER_LABEL;
      x = left;
      y = top;
      widest = 0;
      return place;
    }
    if (y > top && y + part.height > height) {
      x += widest + COLUMN_GAP;
      y = top;
      widest = 0;
    }
    const place = { x, y };
    hasBlocks = true;
    widest = Math.max(widest, part.width);
    right = Math.max(right, x + part.width);
    y += part.height + BETWEEN;
    return place;
  });
}

/**
 * Room for three low blocks and a hint, or half the program's window when that is less, but always
 * room for two: what is under them comes back as soon as a block is dragged out.
 */
const ROOM = 240;
const LEAST = 150;
/** A hint is one line. A sign from another font (⊕) makes Blockly measure it higher than it looks. */
const LINE = 24;

const kindOf = (item: Blockly.FlyoutItem): FlyoutPart['kind'] => {
  const type = item.getType();
  return type === 'sep' ? 'gap' : type === 'label' ? 'label' : 'block';
};

/** Blockly's flyout above the program, laid out by `inColumns`; all else about it is Blockly's. */
export class ColumnFlyout extends Blockly.HorizontalFlyout {
  protected override layout_(contents: Blockly.FlyoutItem[]): void {
    const workspace = this.getWorkspace();
    workspace.scale = this.getFlyoutScale();
    const window = this.targetWorkspace.getMetricsManager().getViewMetrics().height;
    const height = Math.max(LEAST, Math.min(ROOM, window / 2 / workspace.scale));
    const boxes = contents.map((item) => item.getElement().getBoundingRectangle());
    const places = inColumns(
      contents.map((item, index) => ({
        kind: kindOf(item),
        width: boxes[index]!.getWidth(),
        height:
          kindOf(item) === 'label'
            ? Math.min(LINE, boxes[index]!.getHeight())
            : boxes[index]!.getHeight(),
      })),
      height,
    );
    contents.forEach((item, index) => {
      const { left, top } = boxes[index]!;
      const { x, y } = places[index]!;
      item.getElement().moveBy(this.MARGIN + this.tabWidth_ + x - left, this.MARGIN + y - top);
    });
  }

  /** As Blockly's, but as high as the columns reach and not as the highest block is. */
  protected override reflowInternal_(): void {
    const workspace = this.getWorkspace();
    workspace.scale = this.getFlyoutScale();
    const bottom = Math.max(
      0,
      ...this.getContents()
        .filter((item) => kindOf(item) !== 'gap')
        .map((item) => item.getElement().getBoundingRectangle().bottom),
    );
    const height =
      (bottom + this.MARGIN * 0.5) * workspace.scale + Blockly.Scrollbar.scrollbarThickness;
    if (this.getHeight() === height) return;
    this.height_ = height;
    this.position();
    this.targetWorkspace.resizeContents();
    this.targetWorkspace.recordDragTargets();
  }
}
