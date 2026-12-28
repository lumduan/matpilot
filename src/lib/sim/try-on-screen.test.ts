import { describe, expect, it } from 'vitest';
import { readTry, TRY_MAX_AGE_MS, tryData } from './try-on-screen';

describe('the note Try on screen leaves for the Mats page', () => {
  it('names the program’s robot, or none', () => {
    expect(readTry(tryData('robot-1', 5000), 5200)).toEqual({ robotId: 'robot-1' });
    expect(readTry(tryData(null, 5000), 5200)).toEqual({ robotId: null });
  });

  it('is nothing once it is old, from the future, broken or missing', () => {
    expect(readTry(tryData('robot-1', 5000), 5001 + TRY_MAX_AGE_MS)).toBeNull();
    expect(readTry(tryData('robot-1', 9_000_000), 5000)).toBeNull();
    for (const raw of [null, '', 'null', '[]', '{}', '{"robotId":"a"}', '{']) {
      expect(readTry(raw, 5000)).toBeNull();
    }
  });

  it('keeps only a text as the robot’s id', () => {
    expect(readTry('{"robotId":{"a":1},"at":5000}', 5000)).toEqual({ robotId: null });
  });
});
