import { describe, expect, it } from 'vitest';
import type { Zone } from '../scene';
import { levelTrials } from '../level';
import { ALL_LEVELS } from '../projects';
import { nextPlace, questionOf, reachesOf, sidesOf } from './look';
import { IDEAS, type Place } from './search';

const house: Zone = {
  id: 'house',
  label: 'house',
  kind: 'goal',
  colour: 'green',
  xMm: 400,
  yMm: 400,
  widthMm: 200,
  heightMm: 200,
};
const at = (xMm: number, yMm: number, headingDeg: number) => ({ xMm, yMm, headingDeg });

describe('what there is to see at a moment of the run', () => {
  it('says where the place is for the robot, not for the child', () => {
    // The robot is below the house. Headings are counter-clockwise: 90 faces up the mat.
    expect(sidesOf(at(500, 100, 90), house)).toEqual(['ahead']);
    expect(sidesOf(at(500, 100, 0), house)).toEqual(['left']);
    expect(sidesOf(at(500, 100, 180), house)).toEqual(['right']);
    expect(sidesOf(at(500, 100, -90), house)).toEqual(['behind']);
    expect(sidesOf(at(500, 100, 450), house)).toEqual(['ahead']);
    expect(sidesOf(at(450, 550, 0), house)).toEqual(['here']);
  });

  it('takes both answers when the place is between two', () => {
    expect(sidesOf(at(200, 200, 0), house)).toEqual(['ahead', 'left']);
    expect(sidesOf(at(200, 200, 90), house)).toEqual(['ahead', 'right']);
    expect(sidesOf(at(200, 200, 180), house)).toEqual(['right', 'behind']);
  });

  it('says how far the robot got along the way it drove, forward or backward', () => {
    const start = at(100, 500, 0);
    expect(reachesOf(start, at(200, 500, 0), house)).toEqual(['short']);
    expect(reachesOf(start, at(500, 500, 0), house)).toEqual(['level']);
    expect(reachesOf(start, at(800, 500, 0), house)).toEqual(['past']);
    // Beside the house is level with it, whichever way the robot faces.
    expect(reachesOf(at(100, 100, 0), at(500, 100, 0), house)).toEqual(['level']);
    expect(reachesOf(at(900, 500, 0), at(800, 500, 0), house)).toEqual(['short']);
    // At the edge, both are fair.
    expect(reachesOf(start, at(395, 500, 0), house)).toEqual(['short', 'level']);
    // A block that did not move the robot: the way it faces.
    expect(reachesOf(start, start, house)).toEqual(['short']);
  });

  it('goes from flag to flag, then to the place to end in', () => {
    const zigzag = ALL_LEVELS.find((level) => level.id === 'moves-10')!;
    const [trial] = levelTrials(zigzag);
    const frames = [
      { t: 0, pose: at(150, 250, 0) },
      { t: 1000, pose: at(350, 450, 0) },
      { t: 2000, pose: at(550, 250, 0) },
    ];
    const next = (timeMs: number) => nextPlace(trial!, frames as never, timeMs)?.id;
    expect([next(0), next(1000), next(2000)]).toEqual(['flag-1', 'flag-2', 'flag-3']);
    const all = [...frames, { t: 3000, pose: at(750, 450, 0) }];
    expect(nextPlace(trial!, all as never, 3000)?.id).toBe('green');
  });

  it('asks how far once a block that moves is done, and which way for the rest', () => {
    const ask = (idea: Place['idea'], when: Place['moment']['when']) =>
      questionOf({ blockId: 'a', idea, moment: { timeMs: 0, when } });
    for (const idea of IDEAS) {
      expect(ask(idea, 'before'), idea).toBe('side');
      expect(ask(idea, 'during'), idea).toBe('reach');
    }
    expect(IDEAS.filter((idea) => ask(idea, 'after') === 'side')).toEqual(['missing', 'times']);
    expect(ask('distance', 'after')).toBe('reach');
  });
});
