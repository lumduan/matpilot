import { describe, expect, it } from 'vitest';
import { SCENE_COLOURS } from './learn/own-level';
import { SCENE_RGB } from './learn/scene';
import { PALETTE, PALETTE_RGB, paletteHex, readPaletteColour } from './palette';

describe('the colours a child picks from', () => {
  it('are the same on the Mats page and where a level is made', () => {
    expect(SCENE_COLOURS).toBe(PALETTE);
    expect(SCENE_RGB).toBe(PALETTE_RGB);
    expect([...PALETTE].sort()).toEqual(Object.keys(PALETTE_RGB).sort());
    expect(PALETTE).toContain('orange');
  });

  it('are read by name only: a colour’s code, or anything else, is none', () => {
    for (const each of PALETTE) expect(readPaletteColour(each)).toBe(each);
    for (const bad of [
      undefined,
      null,
      '',
      'Orange',
      'orange ',
      '#f08022',
      'url(https://example.org)',
      'red;background:blue',
      'constructor',
      3,
      ['orange'],
      { orange: true },
    ]) {
      expect(readPaletteColour(bad)).toBeNull();
    }
  });

  it('have a code of six digits each', () => {
    expect(paletteHex('orange')).toBe('#f08022');
    for (const each of PALETTE) expect(paletteHex(each)).toMatch(/^#[0-9a-f]{6}$/);
  });
});
