import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PALETTE, paletteHex } from '../palette';
import { KIND_LOOKS, areaLook, areaSizes, flatAreas } from './areas-picture';
import { AREA_KINDS, type AreaKind, type MatArea } from './mat';

const area = (kind: AreaKind, colour?: MatArea['colour']): MatArea => ({
  id: kind,
  name: '',
  kind,
  xMm: 0,
  yMm: 0,
  widthMm: 200,
  heightMm: 100,
  ...(colour ? { colour } : {}),
});

describe('a made mat’s areas in 3D', () => {
  it('looks as the view from above does, area for area', () => {
    const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
    const rule = (selector: string) => {
      const from = css.indexOf(`\n${selector} {`);
      expect(from, selector).toBeGreaterThan(0);
      const body = css.slice(from, css.indexOf('}', from));
      const fill = /fill: rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)/.exec(body)!;
      const hex = fill.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0'));
      return {
        line: /stroke: (#[0-9a-f]{6})/.exec(body)![1],
        fill: `#${hex.join('')}`,
        share: Number(fill[4]) / 100,
      };
    };
    for (const { value: kind } of AREA_KINDS) {
      const plain = kind === 'target' || kind === 'other';
      const { line, share } = rule(
        plain ? '.mat-area rect' : `.mat-area[data-kind='${kind}'] rect`,
      );
      expect([kind, KIND_LOOKS[kind].line, KIND_LOOKS[kind].fillShare]).toEqual([
        kind,
        line,
        share,
      ]);
    }
  });

  it('has the colour chosen for an area, but keep out stays red', () => {
    for (const colour of PALETTE) {
      expect(areaLook(area('target', colour))).toEqual({
        line: paletteHex(colour),
        fill: paletteHex(colour),
        fillShare: 0.2,
        edged: true,
      });
      expect(areaLook(area('avoid', colour))).toEqual(areaLook(area('avoid')));
    }
  });

  it('leaves the objects to the view, which builds them', () => {
    const areas = AREA_KINDS.map(({ value }) => area(value));
    expect(flatAreas({ areas }).map(({ kind }) => kind)).not.toContain('object');
    expect(flatAreas({ areas })).toHaveLength(areas.length - 1);
  });

  it('has lines and names that suit a small mat and a large one', () => {
    expect(areaSizes({ widthMm: 297, heightMm: 210 })).toEqual({ lineMm: 1.5, nameMm: 8 });
    expect(areaSizes({ widthMm: 1050, heightMm: 800 })).toEqual({ lineMm: 4.2, nameMm: 25 });
    expect(areaSizes({ widthMm: 2362, heightMm: 1143 })).toEqual({ lineMm: 8, nameMm: 50 });
  });
});
