import { describe, expect, it } from 'vitest';
import { contrast, inkOn } from '@/lib/mats/area-colour';
import { ROBOT_COLOURS } from './robot-colours';

/** The Robots page's pictures (the maintainer's ask of 2026-12-30). */
describe('the Robots page’s colours', () => {
  it.each(Object.entries(ROBOT_COLOURS))('%s (%s) shows what is drawn on it at 3:1', (_, fill) => {
    expect(contrast(fill, inkOn(fill))).toBeGreaterThanOrEqual(3);
  });

  it('gives each tab, and each thing to open, a colour of its own', () => {
    const { body, wheels, motors, parts, sensors, more, model, floor, rules } = ROBOT_COLOURS;
    const groups = [body, wheels, motors, parts, sensors, more, model, floor, rules];
    expect(new Set(groups).size).toBe(groups.length);
  });
});
