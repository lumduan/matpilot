/**
 * A block's help card, shown when the pointer rests on a block, in the toolbox or the workspace
 * (the maintainer's ask of 2026-12-14: an explanation as VS Code shows one for code, in the
 * language the site shows, with a small moving picture). It takes the place of Blockly's own
 * tooltip for blocks (`Blockly.Tooltip.setCustomTooltip`): the block's words as it shows them, a
 * little scene with its own values (./scene.ts, ./draw.ts), what it does and when to use it
 * (./texts.ts), and the Python it makes: a block of the program its own lines, any other what it
 * would make (./example.ts; ADR 0045). Anything else with a tooltip keeps Blockly's plain one. The card
 * stays inside the window and off its block (./place.ts, the maintainer's ask of 2026-12-15).
 *
 * Browser-only: ./editor.ts installs it once.
 */
import * as Blockly from 'blockly/core';
import { firstLines } from '../block-lines';
import { tabActionsOf } from '../tabs';
import { drawScene } from './draw';
import { examplePython } from './example';
import { placeCard, type Point } from './place';
import { sceneOf, type SceneSource } from './scene';
import { blockHelpTexts } from './texts';

/** The class on Blockly's tooltip box while it shows a card (src/app/globals.css). */
export const HELP_CLASS = 'block-help-tip';

/** A Blockly block read for its scene: its fields, and the number in each input. */
export function sceneSourceOf(block: Blockly.Block): SceneSource {
  return {
    type: block.type,
    // A variable's field holds its id; a picture wants its name.
    field: (name) => {
      const field = block.getField(name);
      if (!field) return null;
      return field instanceof Blockly.FieldVariable
        ? field.getText()
        : String(block.getFieldValue(name));
    },
    number: (name) => {
      const child = block.getInputTargetBlock(name);
      if (!child) return null;
      for (const input of child.inputList) {
        for (const field of input.fieldRow) {
          const value: unknown = field.getValue();
          if (!field.name || value === null || String(value).trim() === '') continue;
          const number = Number(value);
          if (Number.isFinite(number)) return number;
        }
      }
      return null;
    },
    shown: (name) => block.getField(name)?.getText() ?? null,
    text: (name) => {
      const child = block.getInputTargetBlock(name);
      const value: unknown = child?.getField('TEXT') ? child.getFieldValue('TEXT') : null;
      return typeof value === 'string' ? value : null;
    },
  };
}

/** A block's own words as it shows them, a block in one of its holes by its words or "…". */
export function ownWords(block: Blockly.Block): string {
  const parts: string[] = [];
  for (const input of block.inputList) {
    // A hole for more blocks: its "do" or "else" says nothing of the block itself.
    if (input.type === Blockly.inputs.inputTypes.STATEMENT) continue;
    for (const field of input.fieldRow) {
      // A picture (the category's icon) says nothing here.
      if (field instanceof Blockly.FieldImage) continue;
      const text = field.getText().trim();
      if (text) parts.push(text);
    }
    if (input.type === Blockly.inputs.inputTypes.VALUE) {
      const child = input.connection?.targetBlock();
      parts.push(child?.isShadow() ? ownWords(child) : '…');
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** The block a tooltip is for: the block, a field's block, or a picture number's own block. */
export function blockOf(element: unknown): Blockly.Block | null {
  let block: Blockly.Block | null = null;
  if (element instanceof Blockly.Block) block = element;
  else if (element instanceof Blockly.Field) block = element.getSourceBlock();
  // A number or a dial inside a block explains the block it is in.
  while (block?.isShadow() && block.getParent()) block = block.getParent();
  return block;
}

const node = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag);
  made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
};

/** Where the pointer or a finger last was in the window: the card goes by it (./place.ts). */
let pointer: Point = { x: 0, y: 0 };

/** Where the pointer or a finger last was in the window. */
export const lastPointer = (): Point => pointer;

/** The block's own shape on the screen: its path, without the blocks joined under it. */
export function shapeOf(block: Blockly.Block): Element | null {
  if (!(block instanceof Blockly.BlockSvg)) return null;
  return block.pathObject?.svgPath ?? block.getSvgRoot();
}

/** Moves a shown card inside the window and off its block (./place.ts). Blockly has just put it
 * where its own rule says; this runs right after, before the page is drawn. */
function placeOnScreen(div: HTMLElement, block: Blockly.Block): void {
  if (!div.classList.contains(HELP_CLASS) || div.style.display === 'none') return;
  const shape = shapeOf(block);
  if (!shape) return;
  const box = shape.getBoundingClientRect();
  const root = document.documentElement;
  const spot = placeCard(
    { width: div.offsetWidth, height: div.offsetHeight },
    { left: box.left, top: box.top, width: box.width, height: box.height },
    pointer,
    { width: root.clientWidth, height: root.clientHeight },
  );
  div.style.left = `${Math.round(spot.left)}px`;
  div.style.top = `${Math.round(spot.top)}px`;
  div.dataset.side = spot.side;
}

/** A card shows at most so many lines of Python, then "…". */
const PYTHON_LINES = 8;

/** Which of its type's entries in Every block a block is: "if" has one with "else" and one with
 * "else if" (../reference.ts keeps this order; ./example.test.ts checks it). */
export function entryOf(block: Blockly.Block): number {
  if (block.type !== 'controls_if') return 0;
  return block.getInput('IF1') ? 2 : block.getInput('ELSE') ? 1 : 0;
}

/**
 * The Python on a block's card: the lines a block of the program made, a value block's own piece
 * of them; for a block of the toolbox or a loose one, what it would make; and Every block's
 * example (`otherwise`) when neither can be said.
 */
export function cardPython(block: Blockly.Block, otherwise: string): string {
  const own = block.workspace.isFlyout
    ? null
    : (tabActionsOf(block.workspace)?.blockPython?.(block) ?? null);
  return firstLines(own ?? examplePython(block) ?? otherwise, PYTHON_LINES);
}

/** Whether a block has a card: its words in Every block, or a picture. */
export function hasHelp(block: Blockly.Block): boolean {
  return blockHelpTexts().of(block.type) !== null || sceneOf(sceneSourceOf(block)) !== null;
}

/** A block's card: its picture, its words, what it does, when to use it and its Python; null
 * when it has none. The pointer's box (./renderHelp) and a touch screen's sheet (./sheet.ts)
 * show it. */
export function helpCard(block: Blockly.Block): HTMLElement | null {
  const texts = blockHelpTexts();
  const words = texts.of(block.type, entryOf(block));
  const scene = sceneOf(sceneSourceOf(block));
  if (!words && !scene) return null;
  const card = node('div', 'block-help');
  if (scene) card.append(drawScene(scene));
  card.append(node('p', 'block-help-title', ownWords(block)));
  const said = words ?? { what: Blockly.Tooltip.getTooltipOfObject(block), when: '', python: '' };
  const paragraph = (label: string, text: string) => {
    if (!text) return;
    const line = node('p', 'block-help-text');
    line.append(node('strong', '', label), ` ${text}`);
    card.append(line);
  };
  paragraph(texts.labels.what, said.what);
  paragraph(texts.labels.when, said.when);
  const python = cardPython(block, said.python);
  if (python) {
    const code = node('pre', 'block-help-python');
    // As text, never as HTML: a program's names and texts are in it.
    code.append(node('code', '', python));
    card.append(node('p', 'block-help-label', texts.labels.python), code);
  }
  return card;
}

/** Fills Blockly's tooltip box for `element`: a card for a block, Blockly's words otherwise. */
export function renderHelp(div: Element, element: unknown): void {
  const block = blockOf(element);
  const card = block ? helpCard(block) : null;
  if (!block || !card) {
    div.classList.remove(HELP_CLASS);
    div.removeAttribute('lang');
    if (div instanceof HTMLElement) delete div.dataset.side;
    const text = Blockly.Tooltip.getTooltipOfObject(element);
    for (const line of text.split('\n')) div.append(node('div', '', line));
    return;
  }
  div.classList.add(HELP_CLASS);
  div.setAttribute('lang', blockHelpTexts().lang);
  div.append(card);
  // Blockly shows the box and puts it in place once this returns; the card moves right after.
  if (div instanceof HTMLElement) queueMicrotask(() => placeOnScreen(div, block));
}

let installed = false;

/** Puts the cards in place of Blockly's tooltips for blocks (once for the page). */
export function installBlockHelp(): void {
  if (installed) return;
  installed = true;
  const follow = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
  };
  // A finger is seen only where it touches down (a long press does not move).
  document.addEventListener('pointermove', follow, { capture: true, passive: true });
  document.addEventListener('pointerdown', follow, { capture: true, passive: true });
  Blockly.Tooltip.setCustomTooltip((div, element) => renderHelp(div, element));
}
