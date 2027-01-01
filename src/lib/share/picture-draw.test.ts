import { describe, expect, it } from 'vitest';
import { pieceSvg } from './picture-draw';
import type { StackDrawing } from './picture';

const STACK: StackDrawing = {
  blocks: [0, 48, 96].map((top, at) => ({
    left: 0,
    top,
    right: 200 + at * 10,
    bottom: top + 48,
    svg: `<g>block ${at}</g>`,
    images: [],
  })),
  cuts: [
    { at: 48, depth: 0 },
    { at: 96, depth: 0 },
  ],
};

describe('a piece of a stack as an SVG picture', () => {
  it('holds all its blocks, in order, and says its size and language', () => {
    const { svg, width, height } = pieceSvg(STACK, { from: 0, to: 144, goesOnAt: null }, 'th', 2);
    expect(svg).toContain('<g>block 0</g><g>block 1</g><g>block 2</g>');
    expect([width, height]).toEqual([226, 150]);
    expect(svg).toContain('lang="th"');
    expect(svg).toContain('width="452" height="300" viewBox="-3 -3 226 150"');
  });

  it('holds only the blocks of its part', () => {
    const { svg, width } = pieceSvg(STACK, { from: 48, to: 96, goesOnAt: 2 }, 'en', 1);
    expect(svg).toContain('>block 1<');
    expect(svg).not.toContain('>block 0<');
    expect(svg).not.toContain('>block 2<');
    expect(width).toBe(216);
    expect(svg).toContain('viewBox="-3 45 216 63"');
  });

  it('asks for nothing from outside itself', () => {
    const { svg } = pieceSvg(STACK, { from: 0, to: 144, goesOnAt: null }, 'en', 1);
    expect(svg.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:|url\(|href/);
  });
});
