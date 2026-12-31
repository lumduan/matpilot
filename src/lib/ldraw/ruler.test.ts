import { describe, expect, it } from 'vitest';
import { measureEnds, snapEnd } from './ruler';

const ROBOT = { xMm: 200, yMm: 100, headingDeg: 90 };
const SNAPS = [{ xMm: 500, yMm: 400, label: 'the red parcel' }];

describe('the ruler on a level', () => {
  it('goes to a place with a name near the tap, else to 5 mm', () => {
    expect(snapEnd(210, 130, ROBOT, SNAPS).label).toBe('the robot’s middle');
    expect(snapEnd(480, 420, ROBOT, SNAPS)).toEqual(SNAPS[0]);
    expect(snapEnd(302, 298, ROBOT, SNAPS)).toEqual({ xMm: 300, yMm: 300, label: null });
  });

  it('measures the line and, from the robot, its turn', () => {
    const from = snapEnd(200, 100, ROBOT, SNAPS);
    const to = { xMm: 500, yMm: 500, label: null };
    expect(measureEnds([], ROBOT)).toBeNull();
    expect(measureEnds([from], ROBOT)).toMatchObject({ to: null, mm: null, turnDeg: null });
    // The line goes up to the right at 53 degrees; the robot faces up the mat (90): 37 to the right.
    expect(measureEnds([from, to], ROBOT)).toMatchObject({ mm: 500, angleDeg: 53, turnDeg: -37 });
    expect(measureEnds([to, from], ROBOT)).toMatchObject({ mm: 500, turnDeg: null });
  });
});
