import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Colours that words are written in, or on, stay readable (WCAG 1.4.3, 4.5:1), in light and in
 * dark. The Python's: on the page's background, on the line being edited, and on a marked line.
 * VS Code's own light colours do not all reach that on MatPilot's background, so a colour copied
 * from it fails here.
 */

type Rgb = readonly [number, number, number];

const css = readFileSync('src/app/globals.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The custom properties of the first rule with this selector. */
function properties(selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return new Map(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1]!, match[2]!.trim()]),
  );
}

function hex(value: string): Rgb {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (!match) throw new Error(`not a colour of the form #rrggbb: ${value}`);
  return [parseInt(match[1]!, 16), parseInt(match[2]!, 16), parseInt(match[3]!, 16)];
}

/** An `rgba()` colour laid on an opaque one. */
function laidOn(value: string, under: Rgb): Rgb {
  const parts = /^rgba\(([^)]+)\)$/.exec(value)?.[1]?.split(',').map(Number);
  if (parts?.length !== 4) throw new Error(`not an rgba() colour: ${value}`);
  const [r, g, b, a] = parts as [number, number, number, number];
  return [r * a + under[0] * (1 - a), g * a + under[1] * (1 - a), b * a + under[2] * (1 - a)];
}

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((part) => {
    const x = part / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe.each([
  ['light', ':root'],
  ['dark', ":root[data-theme='dark']"],
])('the colours of words in %s', (_, selector) => {
  const all = properties(selector);
  const page = hex(all.get('--bg')!);
  const backgrounds = {
    page,
    'the line being edited': laidOn(all.get('--code-active-line')!, page),
    'a marked line': laidOn(all.get('--code-mark')!, page),
  };
  const colours = [...all].filter(([name]) => name.startsWith('--py-'));

  it('has all the Python colours', () => {
    expect(colours.length).toBe(13);
  });

  it.each(colours)('%s (%s) reads at 4.5:1 on each background', (name, value) => {
    for (const [where, background] of Object.entries(backgrounds)) {
      expect(contrast(hex(value), background), `${name} on ${where}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('has white words on the red of Stop at 4.5:1', () => {
    expect(contrast([255, 255, 255], hex(all.get('--stop-fill')!))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['blue', 'purple', 'orange', 'teal', 'pink'])(
    'has the thinking helper’s %s: words at 4.5:1, border and picture at 3:1',
    (tint) => {
      const background = hex(all.get(`--tint-${tint}-bg`)!);
      expect(contrast(hex(all.get('--text')!), background)).toBeGreaterThanOrEqual(4.5);
      for (const beside of [background, hex(all.get('--surface')!)]) {
        expect(contrast(hex(all.get(`--tint-${tint}`)!), beside)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it('has the ruler’s pink words on a button at 4.5:1', () => {
    const button = hex(all.get('--surface')!);
    expect(contrast(hex(all.get('--ruler-text')!), button)).toBeGreaterThanOrEqual(4.5);
  });
});
