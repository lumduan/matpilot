import { describe, expect, it } from 'vitest';
import { apart, ciede2000, lab, seenBy, type Rgb } from './vision';

const near = (got: Rgb, wanted: Rgb, within: number) =>
  got.forEach((value, k) => expect(Math.abs(value - wanted[k]!)).toBeLessThanOrEqual(within));

describe('colours as somebody colour-blind sees them (ADR 0052)', () => {
  it('leaves white, black and grey as they are, by every method', () => {
    for (const kind of ['protan', 'deutan', 'tritan'] as const) {
      for (const method of ['usual', 'machado'] as const) {
        for (const grey of [0, 90, 170, 255]) {
          near(seenBy(kind, [grey, grey, grey], method), [grey, grey, grey], 0.6);
        }
      }
    }
  });

  it('gives a red-green colour-blind person’s red and green one hue', () => {
    // Viénot 1999: what is seen has red and green light in equal parts, so only blue and yellow.
    for (const kind of ['protan', 'deutan'] as const) {
      for (const rgb of [
        [255, 0, 0],
        [0, 255, 0],
        [214, 48, 49],
        [46, 164, 79],
      ] as const) {
        const [r, g] = seenBy(kind, rgb);
        expect(r).toBeCloseTo(g, 6);
      }
    }
    // The first row and the known picture: pure red is a dark olive to a protan, 0.11238 of the
    // light, and lighter to a deutan, 0.29275 of it.
    near(seenBy('protan', [255, 0, 0]), [94.3, 94.3, 13.2], 0.5);
    near(seenBy('deutan', [255, 0, 0]), [147.0, 147.0, 0], 0.5);
  });

  it('is Machado’s numbers for the pure colours, by that method', () => {
    // The columns of the matrices, as shares of light: a pure colour picks its own column.
    near(seenBy('deutan', [0, 255, 0], 'machado'), [238.6, 213.5, 58.5], 0.6);
    near(seenBy('protan', [0, 0, 255], 'machado'), [0, 89.0, 255], 0.6);
    near(seenBy('tritan', [255, 0, 0], 'machado'), [255, 0, 15.2], 0.8);
  });

  it('measures colours as the CIE does: Sharma’s test pairs', () => {
    const pairs: readonly (readonly [Rgb, Rgb, number])[] = [
      [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
      [[50, 0, 0], [50, -1, 2], 2.3669],
      [[50, 2.49, -0.001], [50, -2.49, 0.0009], 7.1792],
      [[50, 2.5, 0], [73, 25, -18], 27.1492],
      [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
      [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
      [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
    ];
    for (const [a, b, wanted] of pairs) expect(ciede2000(a, b)).toBeCloseTo(wanted, 4);
  });

  it('knows sRGB’s white and red in L*a*b*', () => {
    near(lab([255, 255, 255]), [100, 0, 0], 0.02);
    near(lab([255, 0, 0]), [53.24, 80.09, 67.2], 0.05);
    expect(apart([255, 0, 0], [255, 0, 0])).toBe(0);
  });
});
