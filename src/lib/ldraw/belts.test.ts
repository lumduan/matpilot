import { describe, expect, it } from 'vitest';
import { LIGHT_EVERY, beltLength, beltTravel, cleatCount, placeOnBelt, type Belt } from './belts';

const belt: Belt = { heightMm: 50, onFloorMm: 100 };

describe('a belt in a run’s 3D view (ADR 0047)', () => {
  it('goes once round: along the top, round the front, along the floor, round the back', () => {
    const bend = Math.PI * 25;
    expect(beltLength(belt)).toBeCloseTo(200 + 2 * bend);
    const at = (mm: number) => placeOnBelt(belt, mm);
    expect(at(0)).toEqual({ x: -50, z: 50, turn: 0 });
    expect(at(100).x).toBeCloseTo(50);
    expect(at(100).z).toBeCloseTo(50);
    // The front of the front wheel, facing forward.
    expect(at(100 + bend / 2).x).toBeCloseTo(75);
    expect(at(100 + bend / 2).z).toBeCloseTo(25);
    expect(at(100 + bend / 2).turn).toBeCloseTo(Math.PI / 2);
    // Flat on the floor, facing down.
    expect(at(150 + bend).x).toBeCloseTo(0);
    expect(at(150 + bend)).toMatchObject({ z: 0, turn: Math.PI });
    // The back of the back wheel, facing backward.
    expect(at(200 + bend * 1.5).x).toBeCloseTo(-75);
    expect(at(200 + bend * 1.5).z).toBeCloseTo(25);
  });

  it('has no jump anywhere, however far it went, forward or backward', () => {
    const round = beltLength(belt);
    for (const from of [0, 7 * round, -3 * round]) {
      for (let mm = 0; mm < round + 2; mm += 1) {
        const [a, b] = [placeOnBelt(belt, from + mm), placeOnBelt(belt, from + mm + 1)];
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.001);
        expect(a.z).toBeGreaterThanOrEqual(-1e-9);
        expect(a.z).toBeLessThanOrEqual(50 + 1e-9);
      }
    }
  });

  it('moves backward along the floor as the robot drives forward, one wheel turn’s way a turn', () => {
    const moved = beltTravel(360, 50);
    expect(moved).toBeCloseTo(Math.PI * 50);
    const floor = 100 + Math.PI * 25 + 20;
    expect(placeOnBelt(belt, floor + beltTravel(10, 50)).x).toBeLessThan(
      placeOnBelt(belt, floor).x,
    );
    // So a cleat on the floor stays where it is on the mat, by the diameter it was measured to drive.
    expect(beltTravel(360, 48)).toBeCloseTo(Math.PI * 48);
  });

  it('has cleats all round, one light in every few, however small or long it is', () => {
    for (const each of [
      belt,
      { heightMm: 10, onFloorMm: 10 },
      { heightMm: 300, onFloorMm: 1000 },
    ]) {
      const count = cleatCount(each);
      expect(count % LIGHT_EVERY).toBe(0);
      expect(count).toBeGreaterThanOrEqual(12);
      expect(count).toBeLessThanOrEqual(120);
    }
  });
});
