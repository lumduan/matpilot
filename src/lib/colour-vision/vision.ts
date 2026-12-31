/**
 * How a colour looks to somebody who cannot tell some colours apart, and how far apart two colours
 * are (ADR 0052). Only for measuring: the tests ask it which of MatPilot's colours look alike to
 * whom (./levels.test.ts), and no page loads it.
 *
 * About 8 % of men of European ancestry and 0.4 % of women have red-green colour blindness, and
 * 4 % to 6.5 % of men of Chinese and Japanese ancestry (Birch 2012,
 * https://pubmed.ncbi.nlm.nih.gov/22472762/); 7 of 91 boys of 8 to 13 in one Thai school, 7.7 %,
 * and none of its 101 girls (Eye South East Asia 7(1), 2012,
 * https://he01.tci-thaijo.org/index.php/eyesea/article/view/47573).
 *
 * The simulations, all on linear RGB, are of the three kinds in full (dichromacy). Many people have
 * a milder form, to whom the same colours are nearer than to others but not the same.
 * - Red-green, protan and deutan: Viénot, Brettel and Mollon 1999, "Digital video colourmaps for
 *   checking the legibility of displays by dichromats".
 * - Blue-yellow, tritan (rare): Brettel, Viénot and Mollon 1997, "Computerized simulation of color
 *   appearance for dichromats", which Viénot's one matrix does not suit.
 *   Both with the numbers of libDaltonLens for sRGB screens (public domain),
 *   https://github.com/DaltonLens/libDaltonLens/blob/master/libDaltonLens.c, whose author compared
 *   the methods: https://daltonlens.org/opensource-cvd-simulation/
 * - `machado`: the three of Machado, Oliveira and Fernandes 2009, the matrices for the full form in
 *   their table, https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html:
 *   a second opinion, and what Chrome's "Emulate vision deficiencies" draws, by which the pictures
 *   were looked at.
 */

export type Rgb = readonly [number, number, number];
type Matrix = readonly [Rgb, Rgb, Rgb];

export const DEFICIENCIES = ['protan', 'deutan', 'tritan'] as const;
export type Deficiency = (typeof DEFICIENCIES)[number];

/** An sRGB channel, 0 to 255, as a share of light. */
const toLinear = (value: number): number => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (value: number): number => {
  const v = Math.max(0, Math.min(1, value));
  return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
};

const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const times = (m: Matrix, v: Rgb): Rgb => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];

const VIENOT: Readonly<Record<'protan' | 'deutan', Matrix>> = {
  protan: [
    [0.11238, 0.88762, 0],
    [0.11238, 0.88762, 0],
    [0.00401, -0.00401, 1],
  ],
  deutan: [
    [0.29275, 0.70725, 0],
    [0.29275, 0.70725, 0],
    [-0.02234, 0.02234, 1],
  ],
};

/** Brettel's two half-planes for tritan, and the normal of the plane between them. */
const BRETTEL_TRITAN: { readonly above: Matrix; readonly below: Matrix; readonly normal: Rgb } = {
  above: [
    [1.01277, 0.13548, -0.14826],
    [-0.01243, 0.86812, 0.14431],
    [0.07589, 0.805, 0.11911],
  ],
  below: [
    [0.93678, 0.18979, -0.12657],
    [0.06154, 0.81526, 0.1232],
    [-0.37562, 1.12767, 0.24796],
  ],
  normal: [0.03901, -0.02788, -0.01113],
};

const MACHADO: Readonly<Record<Deficiency, Matrix>> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** The sRGB colour (0 to 255) that looks to everybody as `rgb` looks to somebody with `kind`. */
export function seenBy(kind: Deficiency, rgb: Rgb, method: 'usual' | 'machado' = 'usual'): Rgb {
  const light: Rgb = [toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])];
  const matrix =
    method === 'machado'
      ? MACHADO[kind]
      : kind !== 'tritan'
        ? VIENOT[kind]
        : dot(light, BRETTEL_TRITAN.normal) >= 0
          ? BRETTEL_TRITAN.above
          : BRETTEL_TRITAN.below;
  const seen = times(matrix, light);
  return [fromLinear(seen[0]), fromLinear(seen[1]), fromLinear(seen[2])];
}

/** An sRGB colour in CIE L*a*b* (D65), from IEC 61966-2-1's matrix. */
export function lab(rgb: Rgb): Rgb {
  const light: Rgb = [toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])];
  const [x, y, z] = times(
    [
      [0.4124564, 0.3575761, 0.1804375],
      [0.2126729, 0.7151522, 0.072175],
      [0.0193339, 0.119192, 0.9503041],
    ],
    light,
  );
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const [fx, fy, fz] = [f(x / 0.95047), f(y), f(z / 1.08883)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * CIEDE2000, the CIE's colour difference, of two L*a*b* colours: Sharma, Wu and Dalal 2005,
 * https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/, whose test pairs the test keeps to.
 */
export function ciede2000([L1, a1, b1]: Rgb, [L2, a2, b2]: Rgb): number {
  const rad = Math.PI / 180;
  const seventh = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const g = 0.5 * (1 - seventh((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2));
  const [p1, p2] = [a1 * (1 + g), a2 * (1 + g)];
  const [c1, c2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)];
  const hue = (a: number, b: number) =>
    a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360;
  const [h1, h2] = [hue(p1, b1), hue(p2, b2)];
  const none = c1 * c2 === 0;
  const apart = h2 - h1;
  const turn = none ? 0 : apart > 180 ? apart - 360 : apart < -180 ? apart + 360 : apart;
  const [dL, dC] = [L2 - L1, c2 - c1];
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((turn / 2) * rad);
  const [L, c] = [(L1 + L2) / 2, (c1 + c2) / 2];
  const sum = h1 + h2;
  const h = none
    ? sum
    : Math.abs(apart) <= 180
      ? sum / 2
      : sum < 360
        ? (sum + 360) / 2
        : (sum - 360) / 2;
  const t =
    1 -
    0.17 * Math.cos((h - 30) * rad) +
    0.24 * Math.cos(2 * h * rad) +
    0.32 * Math.cos((3 * h + 6) * rad) -
    0.2 * Math.cos((4 * h - 63) * rad);
  const sL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const sC = 1 + 0.045 * c;
  const sH = 1 + 0.015 * c * t;
  const rT = -2 * seventh(c) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH));
}

/** How far apart two sRGB colours look: to everybody, or to somebody with `kind`. */
export function apart(
  a: Rgb,
  b: Rgb,
  kind: Deficiency | null = null,
  method: 'usual' | 'machado' = 'usual',
): number {
  const seen = (rgb: Rgb) => lab(kind ? seenBy(kind, rgb, method) : rgb);
  return ciede2000(seen(a), seen(b));
}

/**
 * Nearer than this, two colours on a mat count as looking alike (CIEDE2000). There is no standard
 * number for it. A difference of 1 is about the least that is seen when two patches touch; the
 * things on a mat lie apart, are lit from a side, and a child looks from one to the other. What
 * a colour set for charts asks for between colours to be looked up, colour blindness counted in, is
 * 16 to 20 on another scale (CAM02-UCS: Petroff 2021, https://arxiv.org/abs/2107.02270), so 10 is
 * on the strict side of "alike": ADR 0052 lists the pairs just above it too.
 */
export const ALIKE = 10;
