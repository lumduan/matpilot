/**
 * What Blockly asks of the browser that Firefox before 116 does not have:
 * `TextMetrics.fontBoundingBoxAscent` and `fontBoundingBoxDescent`
 * (https://developer.mozilla.org/en-US/docs/Web/API/TextMetrics/fontBoundingBoxAscent), the height of
 * a text's font. Firefox 115 is the last one for Windows 7 and 8. Without them every block's height
 * is NaN, and a Learn level never got past "Loading the blocks…" (found on 2026-12-28).
 *
 * The letters' own height stands in for them. Blockly takes the greater of it and the font's height
 * as it measures that on the page (`updateSize_` in Blockly's field.ts), so the blocks come out the
 * same size. `./editor.ts` imports this before Blockly.
 */

type Measured = Pick<TextMetrics, 'actualBoundingBoxAscent' | 'actualBoundingBoxDescent'>;

/** Gives a `TextMetrics` prototype the font's height where the browser has none. */
export function standInFontHeight(prototype: object): void {
  if ('fontBoundingBoxAscent' in prototype) return;
  const pairs = [
    ['fontBoundingBoxAscent', 'actualBoundingBoxAscent'],
    ['fontBoundingBoxDescent', 'actualBoundingBoxDescent'],
  ] as const;
  for (const [name, letters] of pairs) {
    Object.defineProperty(prototype, name, {
      configurable: true,
      get(this: Measured) {
        // A text of spaces has no letters: some browsers say so with an endless number.
        const height = this[letters];
        return Number.isFinite(height) ? Math.max(0, height) : 0;
      },
    });
  }
}

if (typeof TextMetrics !== 'undefined') standInFontHeight(TextMetrics.prototype);
