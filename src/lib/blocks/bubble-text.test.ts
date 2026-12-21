// @vitest-environment jsdom
import * as Blockly from 'blockly/core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  LINE_EM,
  LINE_GAP_EM,
  THAI_LINE_EM,
  hasThai,
  installBubbleText,
  lineBaselines,
  spaceLines,
  type LineBox,
} from './bubble-text';

const SIZE = 16; // Zelos's 12pt
// Each font's reach above and below the baseline, in ems: Noto Sans (Latin), Noto Sans Thai (both
// as Chrome on Linux measured them in the bubble, 2026-12-21), and an Apple system font's Latin.
const LATIN: LineBox = { ascent: 1.069 * SIZE, descent: 0.293 * SIZE };
const THAI: LineBox = { ascent: 1.061 * SIZE, descent: 0.45 * SIZE };
const APPLE_LATIN: LineBox = { ascent: 0.95 * SIZE, descent: 0.24 * SIZE };

/** Each line's type, top and bottom, where `lineBaselines` puts it. */
function laidOut(lines: readonly LineBox[], thai: boolean) {
  const baselines = lineBaselines(lines, SIZE, thai);
  return lines.map((line, index) => ({
    top: baselines[index]! - line.ascent,
    bottom: baselines[index]! + line.descent,
    baseline: baselines[index]!,
  }));
}

describe('the lines of a warning’s bubble', () => {
  it('are at least 1.5 times the type apart, and clear of each other', () => {
    const lines = laidOut([LATIN, LATIN, LATIN], false);
    expect(lines[0]!.top).toBeCloseTo(0);
    for (let index = 1; index < lines.length; index++) {
      expect(lines[index]!.baseline - lines[index - 1]!.baseline).toBeGreaterThanOrEqual(
        LINE_EM * SIZE,
      );
      expect(lines[index]!.top - lines[index - 1]!.bottom).toBeGreaterThanOrEqual(
        LINE_GAP_EM * SIZE - 1e-9,
      );
    }
  });

  it('give Thai more: its marks above and below never meet the next line’s', () => {
    // The maintainer's report (2026-12-21): in "ถูกใช้", ู ran into the next line, and the marks
    // on "สั่ง" into the line above. Blockly put the lines 1em apart; Thai type is 1.5em tall.
    const lines = laidOut([THAI, THAI, THAI, THAI], true);
    expect(lines[0]!.top).toBeCloseTo(0);
    for (let index = 1; index < lines.length; index++) {
      const pitch = lines[index]!.baseline - lines[index - 1]!.baseline;
      expect(pitch).toBeGreaterThanOrEqual(THAI_LINE_EM * SIZE);
      expect(pitch).toBeGreaterThan(1.5 * SIZE);
      expect(lines[index]!.top - lines[index - 1]!.bottom).toBeGreaterThanOrEqual(
        LINE_GAP_EM * SIZE - 1e-9,
      );
    }
  });

  it('give Thai its room where the line is measured by a Latin font (Safari)', () => {
    const [first, second] = lineBaselines([APPLE_LATIN, APPLE_LATIN], SIZE, true);
    expect(second! - first!).toBeCloseTo(THAI_LINE_EM * SIZE);
  });

  it('follow a font taller than the least room', () => {
    const tall: LineBox = { ascent: 1.3 * SIZE, descent: 0.6 * SIZE };
    const [first, second] = lineBaselines([tall, tall], SIZE, true);
    expect(first).toBeCloseTo(1.3 * SIZE);
    expect(second! - first!).toBeCloseTo((1.3 + 0.6 + LINE_GAP_EM) * SIZE);
  });

  it('keep Blockly’s first line and the least room when nothing could be measured', () => {
    const none: LineBox = { ascent: 0, descent: 0 };
    expect(lineBaselines([none, none, none], SIZE, false)).toEqual([
      SIZE,
      SIZE + LINE_EM * SIZE,
      SIZE + 2 * LINE_EM * SIZE,
    ]);
  });

  it('tell Thai text from English', () => {
    expect(hasThai('มอเตอร์ E ถูกใช้ในสองช่องพร้อมกัน')).toBe(true);
    expect(hasThai('Motor E is used in two places at the same time.')).toBe(false);
  });
});

/** An SVG line of text whose type reaches `box` above and below its baseline. */
function line(text: string, box: LineBox): SVGTextElement {
  const element = document.createElementNS(Blockly.utils.dom.SVG_NS, 'text') as SVGTextElement;
  element.textContent = text;
  element.getBBox = () => {
    const y = Number(element.getAttribute('y'));
    return { x: 0, y: y - box.ascent, width: 100, height: box.ascent + box.descent } as DOMRect;
  };
  return element;
}

describe('spaceLines', () => {
  it('moves each line down to its place, measured where it is', () => {
    const lines = [line('มอเตอร์ E ถูกใช้ในสองช่องพร้อมกัน', THAI), line('ถ้าสองช่องสั่งมัน', THAI)];
    lines.forEach((each, index) => each.setAttribute('y', `${index + 1}em`));
    spaceLines(lines, lines.map((each) => each.textContent).join('\n'));
    const [first, second] = lines.map((each) => Number(each.getAttribute('y')));
    expect(first).toBeCloseTo(THAI.ascent, 1);
    expect(second! - first!).toBeCloseTo(
      Math.max(THAI_LINE_EM * SIZE, THAI.ascent + THAI.descent + LINE_GAP_EM * SIZE),
      1,
    );
  });
});

// Blockly 13's TextBubble makes its lines in createTextFragments and sizes the bubble from them in
// updateBubbleSize, after it (./bubble-text.ts wraps the first). When an upgrade renames either,
// the lines go back to Blockly's 1em apart: this test says so first.
describe('Blockly, as the bubble’s lines use it', () => {
  afterEach(() => {
    // jsdom lays nothing out, so it has no getBBox: the test below lends one.
    delete (SVGElement.prototype as { getBBox?: unknown }).getBBox;
  });

  it('still makes a bubble’s lines in createTextFragments, then sizes it from their box', () => {
    const prototype = Blockly.bubbles.TextBubble.prototype as unknown as Record<string, unknown>;
    expect(typeof prototype.createTextFragments).toBe('function');
    expect(typeof prototype.updateBubbleSize).toBe('function');
    expect(String(prototype.stringToSvg)).toContain('createTextFragments');
    expect(String(prototype.updateBubbleSize)).toContain('getBBox');
  });

  it('spaces the lines Blockly makes, once installed', () => {
    const prototype = Blockly.bubbles.TextBubble.prototype as unknown as {
      createTextFragments(container: SVGGElement, text: string): SVGTextElement[];
    };
    const before = prototype.createTextFragments;
    installBubbleText();
    installBubbleText();
    expect(prototype.createTextFragments).not.toBe(before);
    // Every line measures as Thai type does in Chrome.
    Object.defineProperty(SVGElement.prototype, 'getBBox', {
      configurable: true,
      value(this: SVGElement) {
        const y = Number(this.getAttribute('y'));
        return { x: 0, y: y - THAI.ascent, width: 100, height: THAI.ascent + THAI.descent };
      },
    });
    const container = document.createElementNS(Blockly.utils.dom.SVG_NS, 'g') as SVGGElement;
    const lines = prototype.createTextFragments.call(
      {},
      container,
      'มอเตอร์ E ถูกใช้ในสองช่องพร้อมกัน\nถ้าสองช่องสั่งมันในเวลาเดียวกัน\nคำสั่งที่มาทีหลังจะได้ทำ',
    );
    expect(lines).toHaveLength(3);
    expect(container.querySelectorAll('text')).toHaveLength(3);
    const baselines = lines.map((each) => Number(each.getAttribute('y')));
    expect(baselines).toEqual(
      lineBaselines([THAI, THAI, THAI], SIZE, true).map((y) => Math.round(y * 100) / 100),
    );
  });
});
