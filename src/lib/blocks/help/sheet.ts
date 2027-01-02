/**
 * A block's help card on a touch screen (the maintainer's ask of 2026-12-15). A finger does not
 * rest over a block as a pointer does, so the card comes another way:
 *
 * - a tap on a block of the toolbox shows its card, with "Add to the program" (Blockly's own tap
 *   on a toolbox that closes put the block in the program: the button keeps that one tap away),
 *   which joins it to the end of the program (./join.ts); dragging a block out still adds it as
 *   before;
 * - the block menu (a long press, or a right click) has "What does this block do?" first, for a
 *   block in the program;
 * - the first time a touch screen shows the blocks, a tip says to tap a block (once a browser).
 *   In a Learn level on a phone the blocks are down the page: it waits until they are in view.
 *
 * The card is a sheet across the bottom of a narrow window, or across the top when the bottom
 * would cover the block, and beside the block in a wide one (./place.ts). Its button, a tap
 * elsewhere, Escape or a swipe down closes it. A mouse keeps the card that follows the pointer
 * (./card.ts): only a tap by touch is caught.
 *
 * Browser-only: ../editor.ts installs it once.
 */
import * as Blockly from 'blockly/core';
import { blockOf, hasHelp, helpCard, lastPointer, shapeOf } from './card';
import { fitsAt, joinToProgram, programEnd, programInside } from './join';
import { placeSheet, sheetMaxHeight, SHEET_WIDE, type Box, type Point } from './place';
import { blockHelpTexts } from './texts';

/** The tip shown once a browser, on a touch screen (kept in this browser only). */
export const HINT_KEY = 'matpilot.blockHelp.touchHint.v1';
const HINT_AFTER_MS = 1500;
const HINT_FOR_MS = 7000;
/** How far down a finger moves on the sheet's bar to close it. */
const SWIPE_PX = 40;
/** The block menu's item (Blockly's context menu registry). */
export const MENU_ITEM = 'mp_block_help';

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag);
  made.className = className;
  return made;
};

/** The close button's picture: an × drawn in the text's colour (no emoji, as Icon.tsx). */
function closePicture(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-linecap', 'round');
  svg.append(path);
  return svg;
}

/**
 * What "Add inside" and "Add below" do, drawn: the block that holds others in its colour, and the
 * new one in its own, in it or under it.
 */
function addPicture(inside: boolean, holder: string, added: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 28 26');
  svg.setAttribute('width', '34');
  svg.setAttribute('height', '32');
  svg.setAttribute('aria-hidden', 'true');
  const draw = (d: string, fill: string) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', fill);
    svg.append(path);
  };
  if (inside) {
    draw('M4 3h20v5H9v10h15v5H4z', holder);
    draw('M11 10h13v6H11z', added);
  } else {
    draw('M4 2h20v4H9v4h15v4H4z', holder);
    draw('M4 16h15v7H4z', added);
  }
  return svg;
}

let shown: { sheet: HTMLElement; close: () => void } | null = null;

/** Closes the open sheet, if any. */
export function closeHelpSheet(): void {
  shown?.close();
}

export interface SheetOptions {
  /** Puts the block in the program ("Add to the program"); no button without it. */
  readonly add?: () => void;
  /** Puts it inside the block that ends the program, whose colour this is; `add` is then under it. */
  readonly inside?: { readonly add: () => void; readonly colour: string };
  /** Where the finger or pointer was, in the window. */
  readonly pointer?: Point;
}

/** Shows `block`'s card as a sheet; one that is open closes first. */
export function showHelpSheet(block: Blockly.Block, options: SheetOptions = {}): void {
  closeHelpSheet();
  const card = helpCard(block);
  if (!card) return;
  const texts = blockHelpTexts();
  const root = document.documentElement;
  const view = { width: root.clientWidth, height: root.clientHeight };

  const sheet = element('div', 'block-help-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('lang', texts.lang);
  sheet.setAttribute(
    'aria-label',
    card.querySelector('.block-help-title')?.textContent ?? texts.labels.explain,
  );
  sheet.dataset.testid = 'block-help-sheet';
  sheet.dataset.side = view.width >= SHEET_WIDE ? 'float' : 'bottom';
  const bar = element('div', 'block-help-sheet-bar');
  const grip = element('span', 'block-help-sheet-grip');
  grip.setAttribute('aria-hidden', 'true');
  const close = element('button', 'block-help-sheet-close');
  close.type = 'button';
  close.setAttribute('aria-label', texts.labels.close);
  close.dataset.testid = 'block-help-close';
  close.append(closePicture());
  bar.append(grip, close);
  const body = element('div', 'block-help-sheet-body');
  body.append(card);
  sheet.append(bar, body);
  const adds = element('div', 'block-help-sheet-adds');
  const addButton = (testId: string, label: string, then: () => void, picture?: SVGSVGElement) => {
    const add = element('button', 'block-help-sheet-add');
    add.type = 'button';
    if (picture) add.append(picture);
    add.append(label);
    add.dataset.testid = testId;
    add.addEventListener('click', () => {
      then();
      closeHelpSheet();
    });
    adds.append(add);
  };
  const { add, inside } = options;
  if (inside) {
    const picture = (within: boolean) => addPicture(within, inside.colour, block.getColour());
    addButton('block-help-add-inside', texts.labels.addInside, inside.add, picture(true));
    if (add) addButton('block-help-add', texts.labels.addBelow, add, picture(false));
  } else if (add) addButton('block-help-add', texts.labels.add, add);
  if (adds.childElementCount > 0) sheet.append(adds);
  const rect = shapeOf(block)?.getBoundingClientRect();
  const box: Box = rect
    ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    : { left: 0, top: 0, width: 0, height: 0 };
  // Across a narrow window, no taller than leaves one side of the block clear.
  if (sheet.dataset.side !== 'float') sheet.style.maxHeight = `${sheetMaxHeight(box, view)}px`;
  document.body.append(sheet);
  const spot = placeSheet(
    { width: sheet.offsetWidth, height: sheet.offsetHeight },
    box,
    options.pointer ?? lastPointer(),
    view,
  );
  sheet.dataset.side = spot.side;
  if (spot.side === 'float') {
    sheet.style.left = `${Math.round(spot.left)}px`;
    sheet.style.top = `${Math.round(spot.top)}px`;
  }

  // Closing: the button, Escape, a tap anywhere else, a swipe down on the bar, the window's width
  // changing (a phone turned round), or the blocks going (another page: the phone's own Back).
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') closeHelpSheet();
  };
  const onDown = (event: PointerEvent) => {
    if (!(event.target instanceof Node) || !sheet.contains(event.target)) closeHelpSheet();
  };
  const onResize = () => {
    if (document.documentElement.clientWidth !== view.width) closeHelpSheet();
  };
  let swipeFrom: number | null = null;
  bar.addEventListener('pointerdown', (event) => {
    swipeFrom = event.clientY;
  });
  bar.addEventListener('pointerup', (event) => {
    if (swipeFrom !== null && event.clientY - swipeFrom > SWIPE_PX) closeHelpSheet();
    swipeFrom = null;
  });
  close.addEventListener('click', () => closeHelpSheet());
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onDown, true);
  window.addEventListener('resize', onResize);
  const blocks = shapeOf(block)?.closest('.injectionDiv');
  const stopWatching = blocks ? whenGone(blocks, () => closeHelpSheet()) : null;
  shown = {
    sheet,
    close: () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onResize);
      stopWatching?.();
      sheet.remove();
      shown = null;
    },
  };
  close.focus({ preventScroll: true });
}

/** Puts a copy of a toolbox block in the program: joined to its end where it fits (./join.ts),
 * else loose under the blocks already there (at the top left of what the program shows when it is
 * empty). Scrolled into view, as one step to undo. */
function addFromToolbox(flyout: Blockly.IFlyout, block: Blockly.BlockSvg, inside = false): void {
  const workspace = flyout.targetWorkspace;
  if (!workspace || block.isDisposed()) return;
  const state = Blockly.serialization.blocks.save(block);
  if (!state) return;
  const view = workspace.getMetricsManager().getViewMetrics(true);
  const gap = 24 / workspace.scale;
  const empty = workspace.getTopBlocks(false).length === 0;
  state.x = view.left + gap;
  state.y = empty ? view.top + gap : workspace.getBlocksBoundingBox().bottom + gap;
  Blockly.Events.setGroup(true);
  try {
    const added = Blockly.serialization.blocks.append(state, workspace, { recordUndo: true });
    if (added instanceof Blockly.BlockSvg) {
      if (joinToProgram(added, inside)) {
        // Its place in the program is drawn now, so that the page scrolls to where it is.
        Blockly.renderManagement.triggerQueuedRenders(workspace);
      } else {
        added.scheduleSnapAndBump();
      }
      workspace.scrollBoundsIntoView(added.getBoundingRectangle());
    }
  } finally {
    Blockly.Events.setGroup(false);
  }
  workspace.hideChaff(false);
}

/** What a Blockly 13 gesture holds that the toolbox's tap needs (Blockly's own fields). */
interface GestureInside {
  flyout: Blockly.IFlyout | null;
  targetBlock: Blockly.BlockSvg | null;
  mostRecentEvent: PointerEvent | null;
}

let installed = false;

/** Catches a touch tap on a toolbox block: Blockly's `Gesture.doBlockClick`, wrapped. A
 * Blockly without it keeps its own tap (./gesture.test.ts says when an upgrade renames it). */
function catchToolboxTaps(): void {
  const prototype = Blockly.Gesture.prototype as unknown as {
    doBlockClick?: (this: GestureInside) => void;
  };
  const original = prototype.doBlockClick;
  if (typeof original !== 'function') return;
  prototype.doBlockClick = function (this: GestureInside) {
    const { flyout, targetBlock: block, mostRecentEvent: event } = this;
    if (flyout && block && event?.pointerType === 'touch' && hasHelp(block)) {
      // A block the toolbox greys out (Blockly 13 has no isBlockCreatable) gets no Add button.
      const workspace = flyout.targetWorkspace;
      const mouth = workspace && block.isEnabled() ? programInside(workspace) : null;
      const inside = mouth && fitsAt(mouth, block) ? mouth.getSourceBlock() : null;
      // Nothing goes under "repeat forever": in it is then the only place.
      const below = !inside || programEnd(workspace!) !== null;
      showHelpSheet(block, {
        add: block.isEnabled() && below ? () => addFromToolbox(flyout, block) : undefined,
        inside: inside
          ? { add: () => addFromToolbox(flyout, block, true), colour: inside.getColour() }
          : undefined,
        pointer: { x: event.clientX, y: event.clientY },
      });
      Blockly.Events.setGroup(false);
      return;
    }
    original.call(this);
  };
}

/** "What does this block do?" first in the block menu. */
function registerMenuItem(): void {
  const registry = Blockly.ContextMenuRegistry.registry;
  if (registry.getItem(MENU_ITEM)) return;
  registry.register({
    id: MENU_ITEM,
    scopeType: Blockly.ContextMenuRegistry.ScopeType.BLOCK,
    displayText: () => blockHelpTexts().labels.explain,
    preconditionFn(scope) {
      const block = scope.block ? blockOf(scope.block) : null;
      return block && hasHelp(block) ? 'enabled' : 'hidden';
    },
    callback(scope) {
      const block = scope.block ? blockOf(scope.block) : null;
      if (block) showHelpSheet(block);
    },
    weight: -1,
  });
}

/** How much of the blocks is in the window before the tip: the toolbox at their top is, too. */
const BLOCKS_SEEN = 0.25;

/**
 * Runs `then` when the blocks are in the window: at once on the Blocks page, and in a Learn level
 * on a phone once the page has scrolled down to them. The tip came 1.5 s after the page opened,
 * over the 3D view, with no block to tap in sight, and was gone for good (2026-12-26).
 */
export function whenSeen(blocks: Element, then: () => void): void {
  if (typeof IntersectionObserver === 'undefined') {
    then();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      then();
    },
    { threshold: BLOCKS_SEEN },
  );
  observer.observe(blocks);
}

/**
 * Runs `then` once the blocks are gone: another page was opened, or the blocks were made again. The
 * tip and an open card lay over the Learn map after a child went back to it (2026-12-28).
 * Gives a function that stops watching.
 */
export function whenGone(blocks: Element, then: () => void): () => void {
  const observer = new MutationObserver(() => {
    if (blocks.isConnected) return;
    observer.disconnect();
    then();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/** The tip, once a browser, when the device has no pointer that hovers. */
function hintOnce(): void {
  if (!window.matchMedia?.('(hover: none)').matches) return;
  try {
    if (localStorage.getItem(HINT_KEY) === '1') return;
  } catch {
    return; // No storage here: no tip, rather than one every visit.
  }
  const show = (blocks: Element) => {
    if (!document.querySelector('.blocklyFlyout')) return;
    const hint = element('div', 'block-help-hint');
    hint.setAttribute('role', 'status');
    hint.setAttribute('lang', blockHelpTexts().lang);
    hint.dataset.testid = 'block-help-hint';
    hint.textContent = blockHelpTexts().labels.hint;
    document.body.append(hint);
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // Kept only for this visit: the tip may show again next time.
    }
    const remove = () => {
      hint.remove();
      stopWatching();
    };
    const stopWatching = whenGone(blocks, remove);
    hint.addEventListener('pointerdown', remove);
    window.setTimeout(remove, HINT_FOR_MS);
  };
  window.setTimeout(() => {
    const blocks = document.querySelector('.injectionDiv');
    if (blocks) whenSeen(blocks, () => show(blocks));
  }, HINT_AFTER_MS);
}

/** Installs the touch help (once for the page). */
export function installTouchHelp(): void {
  if (installed) return;
  installed = true;
  catchToolboxTaps();
  registerMenuItem();
  hintOnce();
}
