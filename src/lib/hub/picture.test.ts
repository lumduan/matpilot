import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PART_PICTURES } from '../blocks/fields/images';
import { HUB_ASPECT, HUB_PICTURE, hubPlaces } from './picture';

/** A WebP file's size, from its header (VP8X, VP8L or VP8). */
function webpSize(url: string): { width: number; height: number } {
  const file = readFileSync(join('public', url));
  expect(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 12)).toBe('RIFFWEBP');
  expect(file.toString('latin1', 12, 16)).toBe('VP8X');
  return { width: 1 + file.readUIntLE(24, 3), height: 1 + file.readUIntLE(27, 3) };
}

describe('the pictures of LEGO parts', () => {
  it('has the hub in the shape its places are given for', () => {
    const { width, height } = webpSize(HUB_PICTURE);
    expect(width / height).toBeCloseTo(HUB_ASPECT, 4);
  });

  it('has each part on the blocks in its own shape, sharp on a screen of three pixels to one', () => {
    for (const part of Object.values(PART_PICTURES)) {
      const { width, height } = webpSize(part.src);
      expect(Math.abs(part.width - (part.height * width) / height), part.src).toBeLessThan(0.6);
      expect(height, part.src).toBeGreaterThanOrEqual(3 * part.height);
    }
  });
});

describe('the places on the hub', () => {
  const hub = hubPlaces(10, 20, 720);

  it('puts the lights in the middle of the lid, above the button', () => {
    expect(hub.width).toBeCloseTo(434);
    expect(hub.light(2, 2).x).toBeCloseTo(10 + 434 / 2);
    expect(hub.button.x).toBeCloseTo(hub.light(2, 2).x);
    expect(hub.light(4, 0).y).toBeLessThan(hub.button.y - hub.button.r);
    expect(hub.lightWidth).toBeLessThan(hub.across);
    expect(hub.lightHeight).toBeLessThan(hub.down);
  });

  it('puts the ports beside the first, the third and the last row of lights', () => {
    expect([0, 1, 2].map(hub.portY)).toEqual([0, 2, 4].map((row) => hub.light(row, 0).y));
  });
});
