/**
 * For tests: a white mat picture at 1 px/mm (as ../sim/sensors.ts reads it, row 0 at the top) with
 * rectangles painted on it, given in the MAT frame in mm.
 */
import type { MatPixels } from '../sim/sensors';

export function testPicture(
  width: number,
  height: number,
  rects: readonly { x: number; y: number; w: number; h: number; rgb: readonly number[] }[],
): MatPixels {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const rect of rects) {
    for (let y = rect.y; y < rect.y + rect.h; y += 1) {
      for (let x = rect.x; x < rect.x + rect.w; x += 1) {
        const i = ((height - 1 - y) * width + x) * 4;
        data[i] = rect.rgb[0]!;
        data[i + 1] = rect.rgb[1]!;
        data[i + 2] = rect.rgb[2]!;
      }
    }
  }
  return { width, height, data };
}
