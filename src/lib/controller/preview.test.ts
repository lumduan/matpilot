import { describe, expect, it } from 'vitest';
import { driveOf, driveStyleOf, stepPose } from './preview';
import type { Hands } from './recorder';

const hands = (over: Partial<Hands>): Hands => ({
  left: [0, 0],
  right: [0, 0],
  triggers: [0, 0],
  buttons: [],
  ...over,
});

describe('the preview of a drive', () => {
  it('takes the speed and turn as the drive block does', () => {
    expect(driveOf(hands({ left: [40, 100] }), 'ONE_STICK')).toEqual({ speed: 100, turn: 40 });
    expect(driveOf(hands({ left: [0, 100], right: [0, -100] }), 'TANK')).toEqual({
      speed: 0,
      turn: 100,
    });
    expect(driveOf(hands({ left: [-50, 0], triggers: [20, 100] }), 'RACING')).toEqual({
      speed: 80,
      turn: -50,
    });
  });

  it('drives at the measured speeds: forward, and turning right is clockwise', () => {
    const start = { xMm: 200, yMm: 450, headingDeg: 0 };
    const ahead = stepPose(start, hands({ left: [0, 100] }), 'ONE_STICK', 1000);
    expect(ahead.xMm).toBeCloseTo(395);
    expect(ahead.yMm).toBeCloseTo(450);
    const right = stepPose(start, hands({ left: [100, 0] }), 'ONE_STICK', 1000);
    expect(right.headingDeg).toBeCloseTo(-167);
    expect(right.xMm).toBeCloseTo(200);
  });

  it('finds how the program drives', () => {
    const program = {
      blocks: {
        blocks: [
          {
            type: 'mp_program',
            next: {
              block: {
                type: 'mp_forever',
                inputs: { DO: { block: { type: 'mp_ctrl_drive', fields: { STYLE: 'TANK' } } } },
              },
            },
          },
        ],
      },
    };
    expect(driveStyleOf(program)).toBe('TANK');
    expect(driveStyleOf({ blocks: { blocks: [] } })).toBe('ONE_STICK');
    expect(driveStyleOf(null)).toBe('ONE_STICK');
  });
});
