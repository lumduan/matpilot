import { describe, expect, it } from 'vitest';
import { i420Bytes, toI420 } from './colours';

/** Back to red, green and blue, as a player does it (BT.709, limited range). */
function shown(y: number, u: number, v: number): number[] {
  const light = ((y - 16) * 255) / 219;
  const [blue, red] = [((u - 128) * 255) / 224, ((v - 128) * 255) / 224];
  return [light + 1.5748 * red, light - 0.1873 * blue - 0.4681 * red, light + 1.8556 * blue].map(
    (value) => Math.max(0, Math.min(255, Math.round(value))),
  );
}

describe('toI420', () => {
  it('gives every colour back as it was, to within two of 255', () => {
    const colours = [
      [0, 0, 0],
      [255, 255, 255],
      [128, 128, 128],
      [220, 40, 40],
      [40, 160, 70],
      [40, 80, 210],
      [255, 213, 74],
      [226, 210, 182],
    ];
    const width = colours.length * 2;
    const rgba = new Uint8ClampedArray(width * 2 * 4);
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < width; x += 1) {
        rgba.set([...colours[x >> 1]!, 255], (y * width + x) * 4);
      }
    }
    const out = new Uint8Array(i420Bytes(width, 2));
    toI420(rgba, width, 2, out);
    colours.forEach((colour, k) => {
      for (const at of [2 * k, 2 * k + 1, width + 2 * k, width + 2 * k + 1]) {
        const back = shown(out[at]!, out[2 * width + k]!, out[2.5 * width + k]!);
        back.forEach((value, part) => expect(Math.abs(value - colour[part]!)).toBeLessThan(3));
      }
    });
  });

  it('takes the colour of four points together, and the brightness of each', () => {
    const rgba = new Uint8ClampedArray(16).fill(255);
    rgba.set([0, 0, 0], 0);
    const out = new Uint8Array(i420Bytes(2, 2));
    toI420(rgba, 2, 2, out);
    expect([...out]).toEqual([16, 235, 235, 235, 128, 128]);
  });
});
