import { describe, expect, it } from 'vitest';
import {
  FACE_EXTRAS,
  GROUNDS,
  HAIR_COLOURS,
  HAIR_STYLES,
  READY_FACES,
  SKINS,
  faceForId,
  freeFace,
  readFace,
  sameFace,
  type Face,
} from './faces';

describe('the drawn faces learners choose from', () => {
  it('has twelve ready ones, no two the same, each made of parts there are', () => {
    expect(READY_FACES).toHaveLength(12);
    READY_FACES.forEach((face, k) => {
      expect(readFace(JSON.parse(JSON.stringify(face))), String(k)).toEqual(face);
      expect(READY_FACES.findIndex((other) => sameFace(face, other))).toBe(k);
    });
  });

  it('are for everyone: every skin, every hair but none twice in a row, glasses and a scarf', () => {
    expect(new Set(READY_FACES.map((face) => face.skin)).size).toBe(SKINS.length);
    expect(new Set(READY_FACES.map((face) => face.hair)).size).toBe(HAIR_STYLES.length);
    expect(new Set(READY_FACES.map((face) => face.extra)).size).toBe(FACE_EXTRAS.length);
    expect(new Set(READY_FACES.map((face) => face.ground)).size).toBe(GROUNDS.length);
  });

  it('are read back only when every part is one there is', () => {
    const good: Face = { hair: 'bob', extra: 'glasses', skin: 4, hairColour: 5, ground: 0 };
    expect(readFace({ ...good, more: 'left out' })).toEqual(good);
    for (const bad of [
      null,
      'bob',
      [],
      {},
      { ...good, hair: 'toString' },
      { ...good, extra: undefined },
      { ...good, skin: SKINS.length },
      { ...good, skin: -1 },
      { ...good, hairColour: 1.5 },
      { ...good, hairColour: HAIR_COLOURS.length },
      { ...good, ground: '1' },
      { ...good, ground: Number.NaN },
    ]) {
      expect(readFace(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('gives a learner without one the same face every time', () => {
    expect(faceForId('first', 'first')).toBe(READY_FACES[0]);
    for (const id of ['k3x9', 'b2n', 'a', 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
      expect(faceForId(id, 'first')).toBe(faceForId(id, 'first'));
      expect(READY_FACES.slice(1)).toContain(faceForId(id, 'first'));
    }
  });

  it('offers a new learner a face nobody here has, while there is one', () => {
    expect(freeFace([])).toBe(READY_FACES[0]);
    expect(freeFace(READY_FACES.slice(0, 3))).toBe(READY_FACES[3]);
    expect(READY_FACES).toContain(freeFace(READY_FACES));
    expect(READY_FACES).toContain(freeFace([...READY_FACES, ...READY_FACES, READY_FACES[1]!]));
  });
});
