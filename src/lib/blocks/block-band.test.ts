/**
 * The mark of a block's lines in the Python (ADR 0045) can be seen in both themes, in every block
 * colour: its bar has at least 3:1 with the page behind it (WCAG 2.2, 1.4.11), and the Python on
 * its band stays about as easy to read as beside it. Worked out from src/app/globals.css, which
 * mixes the block's colour with white for the bar and with the background for the band.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORY_COLOURS } from './colours';

const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** `color-mix(in srgb, a share, b)`. */
const mix = (a: Rgb, share: number, b: Rgb): Rgb => [
  a[0] * share + b[0] * (1 - share),
  a[1] * share + b[1] * (1 - share),
  a[2] * share + b[2] * (1 - share),
];
const luminance = (colour: Rgb): number => {
  const [r, g, b] = colour.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

/** A theme's variables: the first block of rules with this selector. */
function variables(selector: string): (name: string) => string {
  const start = css.indexOf(`${selector} {`);
  const rules = css.slice(start, css.indexOf('\n}', start));
  return (name) => {
    const found = new RegExp(`--${name}: ([^;]+);`).exec(rules)?.[1];
    if (!found) throw new Error(`No --${name} in ${selector}`);
    return found;
  };
}

describe.each([
  ['light', ':root'],
  ['dark', ":root[data-theme='dark']"],
])('a block’s lines in the %s theme', (_, selector) => {
  const value = variables(selector);
  const share = (name: string) => Number.parseFloat(value(name)) / 100;
  const page = rgb(value('bg'));
  const bands = Object.entries(CATEGORY_COLOURS).map(([category, colour]) => {
    const bar = mix(rgb(colour), share('band-bar-share'), [255, 255, 255]);
    return { category, bar, fill: mix(bar, share('band-fill-share'), page) };
  });

  it('have a bar that stands out from the page and from the band, for every block colour', () => {
    for (const { category, bar, fill } of bands) {
      expect(contrast(bar, page), `${category} on the page`).toBeGreaterThanOrEqual(3);
      expect(contrast(bar, fill), `${category} on its band`).toBeGreaterThanOrEqual(3);
    }
  });

  it('are as easy to read as the others', () => {
    const text = css
      .slice(css.indexOf(`${selector} {`))
      .match(/--py-\w+(?=:)/g)!
      .map((name) => name.slice(2));
    for (const { category, fill } of bands) {
      expect(contrast(rgb(value('text')), fill), category).toBeGreaterThanOrEqual(7);
      for (const name of new Set(text)) {
        const before = contrast(rgb(value(name)), page);
        const now = contrast(rgb(value(name)), fill);
        expect(now, `--${name} on ${category}`).toBeGreaterThanOrEqual(
          Math.min(4.5, before * 0.75),
        );
      }
    }
  });
});
