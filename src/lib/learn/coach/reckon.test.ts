import { describe, expect, it } from 'vitest';
import {
  call,
  changeVariable,
  compare,
  defineWith,
  callWith,
  driveTo,
  inputValue,
  move,
  moveBy,
  moveUntil,
  navStart,
  number,
  repeat,
  repeatUntil,
  setNumber,
  turn,
  variable,
} from '../blocks';
import { levelTrials } from '../level';
import { ALL_LEVELS } from '../projects';
import { programWorkspace, type BlockState } from '../program';
import { treeOf } from './blocks';
import { aimOf, foretells, reckon } from './reckon';

const start = { xMm: 100, yMm: 100, headingDeg: 0 };
const endOf = (blocks: readonly BlockState[], defines: readonly BlockState[] = []) => {
  const way = reckon(treeOf(programWorkspace(blocks, defines)), start);
  const end = way?.at(-1);
  return end && [end.xMm, end.yMm, end.headingDeg].map((each) => Math.round(each));
};

describe('the robot on paper (ADR 0039)', () => {
  it('drives and turns exactly as far as its blocks say, round after round', () => {
    expect(endOf([move(300)])).toEqual([400, 100, 0]);
    expect(endOf([move(50, 'BACKWARD')])).toEqual([50, 100, 0]);
    // A block turns clockwise, an angle on the mat goes the other way.
    expect(endOf([turn(-90), move(200)])).toEqual([100, 300, 90]);
    expect(endOf([repeat(4, [move(200), turn(-90)])])).toEqual([100, 100, 360]);
    expect(endOf([repeat(2, [move(100), repeat(2, [move(10)])])])).toEqual([340, 100, 0]);
  });

  it('knows variables, functions with inputs, and a place to drive to', () => {
    const grow = [
      setNumber('step', 100),
      repeatUntil(compare(variable('step'), number(300), 'EQ'), [
        moveBy(variable('step')),
        changeVariable('step', 100),
      ]),
    ];
    expect(endOf(grow)).toEqual([400, 100, 0]);
    const side = defineWith('side', ['mm'], [moveBy(inputValue('mm')), turn(90)]);
    expect(
      endOf([callWith('side', ['mm'], [150]), callWith('side', ['mm'], [50])], [side]),
    ).toEqual([250, 50, -180]);
    expect(endOf([navStart(100, 100, 0), driveTo(100, 400)])).toEqual([100, 400, 90]);
  });

  it('says that it does not know: a sensor, or a program that never ends', () => {
    expect(endOf([moveUntil('LINE')])).toBeUndefined();
    expect(endOf([repeatUntil(compare(number(1), number(2)), [move(1)])])).toBeUndefined();
    expect(endOf([call('nothing')])).toBeUndefined();
    const again = defineWith('again', [], [move(1), call('again')]);
    expect(endOf([call('again')], [again])).toBeUndefined();
  });

  it('says how far a way is from the level’s places, and whether it crosses one to keep out of', () => {
    const level = ALL_LEVELS.find((each) => each.id === 'moves-5')!;
    const [trial] = levelTrials(level);
    const outline = { minX: -60, maxX: 120, minY: -70, maxY: 70 };
    const aim = (...blocks: BlockState[]) =>
      aimOf(reckon(treeOf(programWorkspace(blocks)), level.start)!, trial!, outline);
    expect(aim(...level.solution)).toEqual({ far: 0, over: false });
    expect(aim(move(10)).far).toBeGreaterThan(100);
    // Straight to the house, over the flowers.
    expect(aim(move(800))).toEqual({ far: 0, over: true });
  });

  it('is asked only while it ends where the child’s run did', () => {
    const way = [start, { ...start, xMm: 400 }];
    expect(foretells(way, { ...start, xMm: 410 })).toBe(true);
    expect(foretells(way, { ...start, xMm: 300 })).toBe(false);
    expect(foretells(way, { ...start, xMm: 400, headingDeg: 359 })).toBe(true);
    expect(foretells(way, { ...start, xMm: 400, headingDeg: 20 })).toBe(false);
  });
});
