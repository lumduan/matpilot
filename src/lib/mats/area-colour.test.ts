import { describe, expect, it } from 'vitest';
import {
  DARK_INK,
  KEEP_OUT,
  KIND_COLOURS,
  WHITE_INK,
  areaColour,
  chosenColour,
  commonColour,
  contrast,
  inkOn,
} from './area-colour';
import { PALETTE } from '../palette';
import { AREA_KINDS } from './mat';
import { testPicture } from './test-picture';

/** A white picture of 40 × 40 with these rectangles painted on it. */
const picture = (...rects: Parameters<typeof testPicture>[2][number][]) =>
  testPicture(40, 40, rects);
const RED = [211, 48, 47] as const;
const YELLOW = [242, 183, 5] as const;
const GRASS = [154, 213, 124] as const;
const BLACK = [21, 21, 21] as const;
/** A picture as an area has it: itself, and what is round it (white when not said). */
const area = (inside: ReturnType<typeof picture>, around = picture()) => ({ inside, around });
/** All of it one colour. */
const all = (rgb: readonly number[]) => picture({ x: 0, y: 0, w: 40, h: 40, rgb });

describe('the most common colour in a picture', () => {
  it('is the painted one, exactly, whatever white is round it', () => {
    expect(commonColour(picture({ x: 5, y: 5, w: 20, h: 20, rgb: RED }))).toEqual(RED);
  });

  it('is the larger of two', () => {
    const both = picture(
      { x: 0, y: 0, w: 40, h: 25, rgb: YELLOW },
      { x: 0, y: 25, w: 40, h: 15, rgb: RED },
    );
    expect(commonColour(both)).toEqual(YELLOW);
  });

  it('passes over black lines, grey and white, even where they are more', () => {
    const house = picture(
      { x: 0, y: 0, w: 40, h: 20, rgb: [0, 0, 0] },
      { x: 0, y: 20, w: 40, h: 8, rgb: [128, 130, 127] },
      { x: 0, y: 28, w: 40, h: 8, rgb: RED },
    );
    expect(commonColour(house)).toEqual(RED);
  });

  it('counts shades on both sides of red as one colour', () => {
    const [r, g, b] = commonColour(
      picture(
        { x: 0, y: 0, w: 40, h: 12, rgb: [220, 40, 50] },
        { x: 0, y: 12, w: 40, h: 12, rgb: [220, 50, 40] },
        { x: 0, y: 24, w: 40, h: 14, rgb: [40, 90, 220] },
      ),
    )!;
    expect([r, g, b]).toEqual([220, 45, 45]);
  });

  it('is none on a white, a grey or a black mat, or for a thin coloured line on it', () => {
    expect(commonColour(picture())).toBeNull();
    expect(commonColour(picture({ x: 0, y: 0, w: 40, h: 40, rgb: [200, 205, 203] }))).toBeNull();
    expect(commonColour(picture({ x: 0, y: 0, w: 40, h: 40, rgb: [12, 14, 10] }))).toBeNull();
    expect(commonColour(picture({ x: 0, y: 10, w: 40, h: 3, rgb: RED }))).toBeNull();
  });

  it('is not the grass beside a white road, where a rectangle over the road takes some in', () => {
    // The example mat's crossing: a white road with its black line, grass on both sides.
    const road = picture(
      { x: 0, y: 0, w: 8, h: 40, rgb: GRASS },
      { x: 32, y: 0, w: 8, h: 40, rgb: GRASS },
      { x: 18, y: 0, w: 4, h: 40, rgb: BLACK },
    );
    expect(commonColour(road)).toEqual(GRASS);
    expect(commonColour(road, road)).toBeNull();
    // Most of it grass: then it is a place on the grass, and green.
    const lawn = picture({ x: 0, y: 0, w: 28, h: 40, rgb: GRASS });
    expect(commonColour(lawn, road)).toEqual(GRASS);
  });

  it('is the house’s, however loosely the rectangle is drawn round it on the grass', () => {
    const house = picture(
      { x: 0, y: 0, w: 40, h: 18, rgb: GRASS },
      { x: 0, y: 18, w: 40, h: 15, rgb: RED },
    );
    expect(commonColour(house)).toEqual(GRASS);
    expect(commonColour(house, all(GRASS))).toEqual(RED);
  });

  it('is a coloured border’s round a white middle, which the floor round it has not', () => {
    const border = [47, 168, 79] as const;
    const garage = picture(
      { x: 0, y: 0, w: 40, h: 40, rgb: border },
      { x: 4, y: 4, w: 32, h: 32, rgb: [240, 238, 230] },
    );
    expect(commonColour(garage, all(GRASS))).toEqual(border);
  });

  it('does not count what is see-through', () => {
    const clear = picture({ x: 0, y: 0, w: 40, h: 40, rgb: RED });
    for (let i = 3; i < clear.data.length; i += 4) clear.data[i] = 0;
    expect(commonColour(clear)).toBeNull();
  });
});

describe('the colour of an area’s picture', () => {
  it('is the mat’s own there, with white drawn on red and dark on yellow', () => {
    const on = (rgb: readonly number[]) => areaColour(area(all(rgb)), 'target');
    expect(on(RED)).toEqual({ fill: '#d3302f', ink: WHITE_INK });
    expect(on(YELLOW)).toEqual({ fill: '#f2b705', ink: DARK_INK });
  });

  it('is the kind’s own where the mat has none, and before its picture is drawn', () => {
    for (const pixels of [null, area(picture())]) {
      for (const { value } of AREA_KINDS) {
        expect(areaColour(pixels, value).fill).toBe(KIND_COLOURS[value]);
      }
    }
  });

  it('is the red sign on white for Keep out, on any mat', () => {
    expect(areaColour(area(all(YELLOW)), 'avoid')).toEqual(KEEP_OUT);
    expect(areaColour(area(all(YELLOW)), 'avoid', 'orange')).toEqual(KEEP_OUT);
  });

  it('is the one chosen for it, whatever the mat has there and whatever kind it is', () => {
    for (const { value } of AREA_KINDS.filter((each) => each.value !== 'avoid')) {
      expect(areaColour(area(all(GRASS)), value, 'orange').fill).toBe('#f08022');
      expect(areaColour(null, value, 'orange').fill).toBe('#f08022');
    }
  });

  it('always has what is drawn on it at 3:1 or more', () => {
    for (let hue = 0; hue < 360; hue += 7) {
      for (const [saturation, light] of [
        [1, 0.5],
        [0.6, 0.75],
        [0.5, 0.3],
        [0.35, 0.55],
      ] as const) {
        const part = (n: number) => {
          const k = (n + hue / 30) % 12;
          const a = saturation * Math.min(light, 1 - light);
          return Math.round(255 * (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
        };
        const rgb = [part(0), part(8), part(4)];
        const { fill, ink } = areaColour(area(all(rgb)), 'other');
        expect(contrast(fill, ink), `${fill} and ${ink}`).toBeGreaterThanOrEqual(3);
      }
    }
    expect(contrast(KEEP_OUT.fill, KEEP_OUT.ink)).toBeGreaterThanOrEqual(3);
    for (const each of PALETTE) {
      const { fill, ink } = chosenColour(each);
      expect(contrast(fill, ink), each).toBeGreaterThanOrEqual(3);
    }
    for (const fill of Object.values(KIND_COLOURS)) {
      expect(contrast(fill, inkOn(fill))).toBeGreaterThanOrEqual(3);
    }
  });
});
