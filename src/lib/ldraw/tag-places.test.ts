import { describe, expect, it } from 'vitest';
import { READ_PX, tagPlaces, tagWish, type Spot, type TagWish, type ViewTag } from './tag-places';

const VIEW = { width: 860, height: 190 };
/** A word 44 × 18 for the spot at x, y: `drop` below it (over a parcel: above it, 12). */
const wish = (x: number, y: number, drop = 9): TagWish => ({ x, y, width: 44, height: 18, drop });

const apart = (list: readonly TagWish[]) => {
  const at = tagPlaces(list, VIEW);
  return at.every((a, i) =>
    at.every(
      (b, k) =>
        k === i ||
        Math.abs(a.x - b.x) >= (list[i]!.width + list[k]!.width) / 2 ||
        Math.abs(a.y - b.y) >= (list[i]!.height + list[k]!.height) / 2,
    ),
  );
};

// Level 10-2 as it opens: the Blue house, its card, the parcel on the card, and the Red house.
const LEVEL = [wish(400, 47), wish(412, 84), wish(418, 72, -12), wish(490, 84)];

describe('where the words over the 3D view go (ADR 0052)', () => {
  it('puts a word where it is best, and points at its thing', () => {
    const [zone, parcel] = tagPlaces([wish(400, 100), wish(200, 100, -12)], VIEW);
    expect(zone).toEqual({ x: 400, y: 109, far: 9, turn: -90 });
    expect(parcel).toEqual({ x: 200, y: 88, far: 12, turn: 90 });
  });

  it('moves one that would lie on another, not far, and still points at its own thing', () => {
    expect(apart(LEVEL)).toBe(true);
    tagPlaces(LEVEL, VIEW).forEach((place, k) => {
      const turn = (place.turn * Math.PI) / 180;
      expect(place.x + place.far * Math.cos(turn)).toBeCloseTo(LEVEL[k]!.x);
      expect(place.y + place.far * Math.sin(turn)).toBeCloseTo(LEVEL[k]!.y);
      expect(place.far).toBeLessThan(55);
    });
  });

  it('covers no other thing’s spot', () => {
    tagPlaces(LEVEL, VIEW).forEach((place, k) =>
      LEVEL.forEach((other, i) => {
        if (i === k) return;
        const on = Math.abs(other.x - place.x) < 22 && Math.abs(other.y - place.y) < 9;
        expect(on, `${k} on ${i}`).toBe(false);
      }),
    );
  });

  it('covers no parcel with its own word', () => {
    // Two parcels one behind the other, as the barriers of level 13-3: the nearer one's word has
    // the farther one in its place.
    const [, near] = tagPlaces([wish(400, 60, -12), wish(402, 82, -12)], VIEW);
    const beside = Math.abs(near!.x - 402) >= 22;
    expect(beside || near!.y + 9 <= 82).toBe(true);
  });

  it('keeps a word in the view, where there is room', () => {
    const [low, side] = tagPlaces([wish(400, 188), wish(858, 60)], VIEW);
    expect(low!.y + 9).toBeLessThanOrEqual(VIEW.height);
    expect(side!.x + 22).toBeLessThanOrEqual(VIEW.width);
  });

  it('leaves one with no free place where it is best', () => {
    const crowd = Array.from({ length: 60 }, () => wish(400, 100));
    const at = tagPlaces(crowd, VIEW);
    expect(at).toHaveLength(60);
    expect(at.at(-1)).toMatchObject({ x: 400, y: 109 });
  });

  const SIZE = { width: 44, height: 18 };
  /** The mat seen from straight above, `scale` pixels to a millimetre. */
  const above =
    (scale: number) =>
    (xMm: number, yMm: number): Spot => ({ x: xMm * scale, y: 190 - yMm * scale, behind: false });
  const area: ViewTag = { id: 'a', text: 'Red', xMm: 500, yMm: 500, widthMm: 200, heightMm: 200 };

  it('writes on an area’s near edge, and under a small one, so that it is still seen', () => {
    const large = tagWish({ ...area, xMm: 300, yMm: 200 }, SIZE, null, above(0.4), VIEW)!;
    expect(large).toMatchObject({ x: 120, y: 140 }); // a little inside the edge, at 150
    expect(large.y + large.drop).toBeCloseTo(150);
    const small = { ...area, xMm: 300, yMm: 200, widthMm: 60, heightMm: 60 };
    const wish = tagWish(small, SIZE, null, above(0.4), VIEW)!;
    const covered = 190 - (200 - 30) * 0.4 - (wish.y + wish.drop - SIZE.height / 2);
    expect(covered).toBeCloseTo((60 * 0.4) / 3);
  });

  it('writes over a parcel, wherever it is now', () => {
    const top = { x: 70, y: 80, behind: false };
    expect(tagWish({ ...area, onSolid: true }, SIZE, top, above(0.1), VIEW)).toEqual({
      ...SIZE,
      x: 70,
      y: 80,
      drop: -12,
    });
  });

  it('says nothing twice: not while the mat’s own letters can be read', () => {
    const named = { ...area, xMm: 200, yMm: 200, printedMm: 32 };
    expect(tagWish(named, SIZE, null, above((READ_PX - 1) / 32), VIEW)).not.toBeNull();
    expect(tagWish(named, SIZE, null, above((READ_PX + 1) / 32), VIEW)).toBeNull();
  });

  it('shows none for a thing out of the view, or behind the camera', () => {
    expect(tagWish({ ...area, xMm: 5000 }, SIZE, null, above(0.4), VIEW)).toBeNull();
    const top = { x: 70, y: 80, behind: true };
    expect(tagWish({ ...area, onSolid: true }, SIZE, top, above(0.1), VIEW)).toBeNull();
  });
});
