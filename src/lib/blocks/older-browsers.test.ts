import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { standInFontHeight } from './older-browsers';

describe('the height of a font in Firefox before 116', () => {
  it('is the letters’ own height, a number for any text', () => {
    class OldMetrics {
      constructor(
        readonly actualBoundingBoxAscent: number,
        readonly actualBoundingBoxDescent: number,
      ) {}
    }
    standInFontHeight(OldMetrics.prototype);
    const heights = (metrics: OldMetrics) => {
      const { fontBoundingBoxAscent, fontBoundingBoxDescent } = metrics as unknown as TextMetrics;
      return [fontBoundingBoxAscent, fontBoundingBoxDescent];
    };
    expect(heights(new OldMetrics(11, 3))).toEqual([11, 3]);
    expect(heights(new OldMetrics(-Infinity, NaN))).toEqual([0, 0]);
    expect(heights(new OldMetrics(8, -2))).toEqual([8, 0]);
  });

  it('is left alone where the browser has it', () => {
    class NewMetrics {
      get fontBoundingBoxAscent() {
        return 15;
      }
    }
    standInFontHeight(NewMetrics.prototype);
    expect(new NewMetrics().fontBoundingBoxAscent).toBe(15);
    expect('fontBoundingBoxDescent' in NewMetrics.prototype).toBe(false);
  });

  it('is there before Blockly measures anything', () => {
    const editor = readFileSync(new URL('./editor.ts', import.meta.url), 'utf8');
    const first = editor.match(/^import [^;]*;/m)?.[0];
    expect(first).toBe("import './older-browsers';");
  });
});
