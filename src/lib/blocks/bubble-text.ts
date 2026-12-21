/**
 * Room between the lines of a block's warning bubble, so that Thai can be read in it (the
 * maintainer's report of 2026-12-21, from a phone: level 14-6's note in Thai, its lines on top of
 * each other).
 *
 * Blockly 13's `TextBubble` (the warning mark's bubble, the only one that shows plain text) draws
 * each line of its text as an SVG `<text>`, the first with its baseline 1em from the top and each
 * next one 1em lower (`createTextFragments`: y="1em", "2em", …), then sizes the bubble to the box
 * of its lines (`updateBubbleSize`, from `getBBox`). One em is less than a line of type is tall.
 * Latin letters fit it, almost; Thai does not: a tone mark stacked on an upper vowel (สั่ง) reaches
 * about 1em above the baseline, a lower vowel (ถูก) almost half an em below it (Noto Sans Thai:
 * 1.061em and 0.45em). So each line's lower vowels ran into the next line's marks.
 *
 * `installBubbleText` wraps `createTextFragments`: once Blockly has made the lines, each one is
 * measured and they are set `lineBaselines` apart, the first at the top. Blockly then right-aligns
 * them (right-to-left only) and sizes the bubble from where they are, as it always did. The
 * bubble's text is in a normal weight in Thai blocks (src/app/globals.css). A Blockly that has no
 * `createTextFragments` keeps its own lines (./bubble-text.test.ts says when an upgrade renames it).
 *
 * ADR 0029, "Thai in the blocks' small text (2026-12-21)".
 */
import * as Blockly from 'blockly/core';

/** How far above and below its baseline a line's type reaches, in the bubble's pixels. */
export interface LineBox {
  readonly ascent: number;
  readonly descent: number;
}

/** Lines at least this many ems apart: 1.5, as WCAG 1.4.12 asks of text spacing. */
export const LINE_EM = 1.5;
/**
 * In a text with Thai in it: more. Safari measures a line by the page's font, not by the Thai font
 * it falls back to, so the measured line can be shorter than its Thai marks (Thonburi on an iPhone).
 */
export const THAI_LINE_EM = 1.7;
/** And at least this much clear between one line's type and the next one's, in ems. */
export const LINE_GAP_EM = 0.2;

const THAI = /[฀-๿]/;

/** True when a text has a Thai letter or mark in it. */
export const hasThai = (text: string): boolean => THAI.test(text);

/**
 * Where each line's baseline goes, from the top of the bubble's text: the first line's type starts
 * at the top, and the lines are the same distance apart, the larger of `LINE_EM` (`THAI_LINE_EM`
 * with Thai in the text) and the tallest type of any line plus `LINE_GAP_EM`. A line that was not
 * measured (no layout, or an empty line) counts as Blockly's 1em above the baseline.
 */
export function lineBaselines(
  lines: readonly LineBox[],
  fontSize: number,
  thai: boolean,
): number[] {
  const measured = lines.filter((line) => line.ascent + line.descent > 0);
  const ascent = Math.max(fontSize, ...measured.map((line) => line.ascent));
  const descent = Math.max(0, ...measured.map((line) => line.descent));
  const pitch = Math.max(
    (thai ? THAI_LINE_EM : LINE_EM) * fontSize,
    ascent + descent + LINE_GAP_EM * fontSize,
  );
  const first = lines[0] && lines[0].ascent + lines[0].descent > 0 ? lines[0].ascent : ascent;
  return lines.map((_, index) => first + index * pitch);
}

/** The bubble's font size in pixels: the type Blockly's renderer sets (12pt in Zelos). */
function fontSizeOf(element: Element): number {
  const size = Number.parseFloat(getComputedStyle(element).fontSize);
  return Number.isFinite(size) && size > 0 ? size : 16;
}

/** How far a line's type reaches above and below its baseline, laid out with it at 0. */
function measure(line: SVGTextElement): LineBox {
  try {
    const box = line.getBBox();
    return { ascent: -box.y, descent: box.y + box.height };
  } catch {
    // Not laid out: counted as Blockly's 1em.
    return { ascent: 0, descent: 0 };
  }
}

/** Moves the bubble's lines `lineBaselines` apart. */
export function spaceLines(lines: readonly SVGTextElement[], text: string): void {
  const first = lines[0];
  if (!first) return;
  // All at 0 first, so one layout measures them all.
  for (const line of lines) line.setAttribute('y', '0');
  const boxes = lines.map(measure);
  const baselines = lineBaselines(boxes, fontSizeOf(first), hasThai(text));
  lines.forEach((line, index) => {
    line.setAttribute('y', String(Math.round(baselines[index]! * 100) / 100));
  });
}

/** What Blockly 13's `TextBubble` has that this wraps (its own method, protected in TypeScript). */
interface TextBubbleInside {
  createTextFragments?: (container: SVGGElement, text: string) => SVGTextElement[];
}

let installed = false;

/** Spaces the lines of every warning bubble from now on (once for the page). */
export function installBubbleText(): void {
  if (installed) return;
  installed = true;
  const prototype = Blockly.bubbles.TextBubble.prototype as unknown as TextBubbleInside;
  const original = prototype.createTextFragments;
  if (typeof original !== 'function') return;
  prototype.createTextFragments = function (container, text) {
    const lines = original.call(this, container, text);
    spaceLines(lines, text);
    return lines;
  };
}
