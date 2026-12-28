import { describe, expect, it } from 'vitest';
import {
  charLights,
  DARK_LIGHTS,
  iconLights,
  IDLE_LIGHTS,
  lightIndex,
  lightShare,
  LIGHTS_COUNT,
  numberLights,
  turnedLights,
  type HubSide,
  type Lights,
} from './lights';

/** A picture as rows: '#' lit, '+' dimly, '.' dark. */
const rows = (lights: Lights | null) =>
  lights === null
    ? null
    : Array.from({ length: 5 }, (_, r) =>
        lights
          .slice(r * 5, r * 5 + 5)
          .map((value) => (value === 100 ? '#' : value > 0 ? '+' : '.'))
          .join(''),
      );

describe('the hub’s letters', () => {
  it('has a picture of 25 lights for each of the 95 characters from space to "~"', () => {
    const drawn = new Set<string>();
    for (let code = 32; code <= 126; code += 1) {
      const lights = charLights(String.fromCharCode(code));
      expect(lights, String.fromCharCode(code)).toHaveLength(LIGHTS_COUNT);
      expect(lights!.every((value) => value === 0 || value === 100)).toBe(true);
      drawn.add(rows(lights)!.join(''));
    }
    // Every one its own but for a few that look the same on so few lights.
    expect(drawn.size).toBeGreaterThan(85);
    expect(charLights(' ')).toEqual(DARK_LIGHTS);
  });

  it('draws A, a and 1 as the firmware’s font does', () => {
    expect(rows(charLights('A'))).toEqual(['.##..', '#..#.', '####.', '#..#.', '#..#.']);
    expect(rows(charLights('a'))).toEqual(['.....', '.###.', '#..#.', '#..#.', '.####']);
    expect(rows(charLights('1'))).toEqual(['..#..', '.##..', '..#..', '..#..', '.###.']);
  });

  it('has none for a character the hub cannot show', () => {
    for (const char of ['ก', 'é', '😀', '\n', '\u007f', '', 'ab', 'constructor']) {
      expect(charLights(char), char).toBeNull();
    }
  });
});

describe('icons and numbers', () => {
  it('draws the icons by their names', () => {
    expect(rows(iconLights('HAPPY'))).toEqual(['##.##', '##.##', '.....', '#...#', '.###.']);
    expect(rows(iconLights('UP'))).toEqual(['..#..', '.###.', '#####', '.###.', '.###.']);
    expect(iconLights('FULL')!.every((value) => value === 100)).toBe(true);
    expect(iconLights('NOT_AN_ICON')).toBeNull();
    expect(iconLights('toString')).toBeNull();
  });

  it('shows a number as two slim digits, the fraction dropped', () => {
    expect(rows(numberLights(42))).toEqual(['#..##', '##..#', '##.##', '.#.#.', '.#.##']);
    expect(rows(numberLights(7))).toEqual(['##.##', '##..#', '##..#', '##..#', '##..#']);
    expect(numberLights(4.7)).toEqual(numberLights(4));
    expect(numberLights(-0.9)).toEqual(numberLights(0));
  });

  it('puts a light at half brightness in the middle for a number below 0', () => {
    expect(rows(numberLights(-7))).toEqual(['##.##', '##..#', '##+.#', '##..#', '##..#']);
    expect(numberLights(-7)[12]).toBe(50);
  });

  it('shows > above 99 and < below -99', () => {
    expect(numberLights(99)).not.toEqual(charLights('>'));
    expect(numberLights(100)).toEqual(charLights('>'));
    expect(numberLights(-100)).toEqual(charLights('<'));
  });
});

describe('one light, and the hub turned', () => {
  it('finds the light of a row and a column, and none outside the 5 × 5', () => {
    expect(lightIndex(0, 0)).toBe(0);
    expect(lightIndex(1, 3)).toBe(8);
    expect(lightIndex(4, 4)).toBe(24);
    expect(lightIndex(2.9, 0.9)).toBe(10);
    for (const [row, column] of [
      [5, 0],
      [0, 5],
      [-1, 0],
      [0, -1],
      [255, 0],
      [1000, 1000],
    ] as const) {
      expect(lightIndex(row, column), `${row}, ${column}`).toBeNull();
    }
    // Only the last 8 bits of each are kept.
    expect(lightIndex(256, 257)).toBe(1);
  });

  it('turns a picture so that its top is at the side that is up', () => {
    const up = iconLights('UP')!;
    const turned = (side: HubSide) => rows(turnedLights(up, side));
    expect(turned('TOP')).toEqual(rows(up));
    expect(turned('FRONT')).toEqual(rows(up));
    // The arrow points to the left of the hub as it lies, then down, then to the right.
    expect(turned('LEFT')).toEqual(['..#..', '.####', '#####', '.####', '..#..']);
    expect(turned('BOTTOM')).toEqual(['.###.', '.###.', '#####', '.###.', '..#..']);
    expect(turned('BACK')).toEqual(turned('BOTTOM'));
    expect(turned('RIGHT')).toEqual(['..#..', '####.', '#####', '####.', '..#..']);
  });

  it('keeps every light when it turns', () => {
    const each = Array.from({ length: LIGHTS_COUNT }, (_, i) => i * 4);
    for (const side of ['LEFT', 'BOTTOM', 'RIGHT'] as const) {
      expect([...turnedLights(each, side)].sort((a, b) => a - b)).toEqual(each);
    }
  });
});

describe('a program that has ended', () => {
  it('leaves the hub’s square and the first slot’s light', () => {
    expect(rows(IDLE_LIGHTS)).toEqual(['.###.', '.###.', '.###.', '.....', '#....']);
  });

  it('draws a light brighter the larger its number, the dimmest still seen', () => {
    expect(lightShare(0)).toBe(0);
    expect(lightShare(1)).toBeGreaterThan(0.3);
    expect(lightShare(50)).toBeGreaterThan(lightShare(10));
    expect(lightShare(100)).toBeCloseTo(1);
    expect(lightShare(250)).toBeCloseTo(1);
  });
});
