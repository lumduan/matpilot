/**
 * A picture's red, green and blue as the brightness and two colour differences a film is kept in
 * (ITU-T BT.709, limited range, the colour of four points together: I420). Browsers do this
 * themselves, each another way: Chrome 159 uses the full range, which older apps show too dark,
 * and Firefox 159 uses BT.601 but says BT.709 (measured 2027-01-02, ADR 0062). Done here, a film has
 * the same colours from every browser, and its file says truly what they are. About 3 ms for a
 * picture of 960 × 720 on a computer of 1.7 GHz.
 */
import type { FilmColours } from './mp4';

/** What the file says of the colours below: 1 is BT.709 in each of H.273's tables. */
export const FILM_COLOURS: FilmColours = {
  primaries: 1,
  transfer: 1,
  matrix: 1,
  fullRange: false,
};

/** How many bytes a picture takes: one for each point, and two for each four. */
export const i420Bytes = (width: number, height: number) => (width * height * 3) / 2;

/** Puts `rgba` into `out`; both sides of the picture are even. In whole numbers of 1/65536. */
export function toI420(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  out: Uint8Array,
): void {
  const points = width * height;
  let u = points;
  let v = points + points / 4;
  for (let y = 0; y < height; y += 2) {
    for (let at = y * width, end = at + width; at < end; at += 2) {
      const below = at + width;
      const a = at * 4;
      const c = below * 4;
      const ar = rgba[a]!;
      const ag = rgba[a + 1]!;
      const ab = rgba[a + 2]!;
      const br = rgba[a + 4]!;
      const bg = rgba[a + 5]!;
      const bb = rgba[a + 6]!;
      const cr = rgba[c]!;
      const cg = rgba[c + 1]!;
      const cb = rgba[c + 2]!;
      const dr = rgba[c + 4]!;
      const dg = rgba[c + 5]!;
      const db = rgba[c + 6]!;
      out[at] = (11966 * ar + 40254 * ag + 4064 * ab + 1081344) >> 16;
      out[at + 1] = (11966 * br + 40254 * bg + 4064 * bb + 1081344) >> 16;
      out[below] = (11966 * cr + 40254 * cg + 4064 * cb + 1081344) >> 16;
      out[below + 1] = (11966 * dr + 40254 * dg + 4064 * db + 1081344) >> 16;
      const red = ar + br + cr + dr;
      const green = ag + bg + cg + dg;
      const blue = ab + bb + cb + db;
      out[u] = (-6596 * red - 22188 * green + 28784 * blue + 33685504) >> 18;
      out[v] = (28784 * red - 26145 * green - 2639 * blue + 33685504) >> 18;
      u += 1;
      v += 1;
    }
  }
}
