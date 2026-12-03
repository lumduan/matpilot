import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { autoSpeed } from '../robots/motion';
import { newRobot } from '../robots/profile';
import {
  balanceWords,
  GRAVITY_MM_S2,
  modelBalance,
  partsWords,
  weightWords,
  type BalanceInput,
  type ModelBalance,
} from './balance';
import type { Vec3 } from './model';
import { readLdraw } from './model';
import { robotFromModel } from './robot-from-model';
import { DRIVING_BASE, realBoxTable } from './test-models';

const table = realBoxTable();
const fixture = (name: string) => {
  const read = readLdraw(
    readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8'),
    name,
  );
  if (!read.ok) throw new Error(read.message);
  const found = robotFromModel(read.model, table);
  if (!found.ok) throw new Error(found.message);
  return found.robot;
};
/** How fast the example robot's drive base speeds up and slows down: 56 mm wheels, large motors. */
const robot = newRobot();
const DRIVE_BASE = autoSpeed({
  ...robot,
  wheels: { ...robot.wheels, diameterMm: 56, trackMm: 112 },
  drive: { ...robot.drive, motor: 'spike-large' },
}).straightAccelerationMmS2;

/** A box's corners, ROBOT frame, mm. */
const box = (min: Vec3, max: Vec3): Vec3[] => {
  const out: Vec3[] = [];
  for (const x of [min[0], max[0]])
    for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) out.push([x, y, z]);
  return out;
};
const label = (name: string) => ({ kind: 'label', name }) as const;
/** A ball caster's ball at (x, y), as ./robot-from-model.ts hands it: where it touches the floor. */
const ball = (x: number, y = 0) => ({
  corners: [[x, y, 0]] as Vec3[],
  what: label('ball caster'),
});
/** A colour sensor's box, looking down, its front `x` mm ahead and 8.4 mm up. */
const sensor = (x: number, y = 0) => ({
  corners: box([x - 24, y - 12, 8.4], [x, y + 12, 32.4]),
  what: label('colour sensor'),
});
const input = (point: Vec3, parts: BalanceInput['parts']): BalanceInput => ({
  parts,
  weight: { point, grams: 400 },
  wheels: { diameterMm: 56, widthMm: 14, trackMm: 112 },
});
const stands = (balance: ModelBalance) => {
  if (balance.state !== 'stands') throw new Error(`it ${balance.state}`);
  return balance;
};

describe('where a robot made from a LEGO model stands, and what tips it', () => {
  it('the example robot: on its wheels and its ball caster, and only a hard stop tips it', () => {
    const found = fixture('claw-bot.ldr');
    const balance = stands(found.balance!);
    // Its weight: the parts' published weights at the middle of each box (./weights.ts).
    expect(balance.weight.grams).toBeCloseTo(found.weight.grams, 6);
    expect(balance.weight.xMm).toBeCloseTo(-21.0, 1);
    expect(balance.weight.yMm).toBeCloseTo(-1.3, 1);
    expect(balance.weight.zMm).toBeCloseTo(49.6, 1);
    // The ball caster's ball touches the floor 80 mm behind the axle.
    expect(balance.on).toMatchObject({ what: 'the ball caster', leanDeg: 0, zMm: 0 });
    expect(balance.on.xMm).toBeCloseTo(-80, 6);
    expect(balance.also).toBeNull();
    // Nothing ahead touches the floor: the fingers' tips are the first a lean forward meets.
    expect(balance.tips!.way).toBe('forward');
    expect(balance.tips!.onto!.what).toBe('claw-right.ldr and claw-left.ldr');
    expect(balance.tips!.atMmS2).toBeCloseTo(
      (GRAVITY_MM_S2 * -balance.weight.xMm) / balance.weight.zMm,
      6,
    );
    expect(DRIVE_BASE).toBeCloseTo(733, 0);
    const words = balanceWords(balance, DRIVE_BASE);
    expect(words.warn).toBe(false);
    expect(words.text).toBe(
      'Its weight is 21 mm behind the wheels’ axle, 1.3 mm to the right and 50 mm up: it stands on its wheels and the ball caster. Only stopping (or starting backward) faster than 4148 mm/s² tips it forward onto claw-right.ldr and claw-left.ldr: 5.6 times its drive base’s 733 mm/s².',
    );
  });

  it('the example robot as the maintainer built it on 2026-12-03: every stop tips it forward', () => {
    // Its drive module 4 studs further back (PR #85). The real robot leant forward onto its
    // colour sensors even standing still; the boxes say that every stop tips it.
    const found = fixture('claw-bot-tipped.ldr');
    const balance = stands(found.balance!);
    expect(balance.weight.xMm).toBeCloseTo(-2.4, 1);
    expect(balance.tips!.atMmS2).toBeCloseTo(480, 0);
    const words = balanceWords(balance, DRIVE_BASE);
    expect(words.warn).toBe(true);
    expect(words.text).toBe(
      'Its weight is 2.4 mm behind the wheels’ axle, 1.3 mm to the right and 50 mm up: it stands on its wheels and the ball caster, but stopping (or starting backward) tips it forward onto claw-right.ldr and claw-left.ldr every time: 480 mm/s² tips it, and its drive base speeds up and slows down at 733 mm/s². Move heavy parts back, or the wheels forward.',
    );
  });

  it('a robot with nothing but its wheels on the floor leans onto the first part a lean meets', () => {
    const read = readLdraw(DRIVING_BASE, 'base.ldr');
    if (!read.ok) throw new Error(read.message);
    const found = robotFromModel(read.model, table);
    if (!found.ok) throw new Error(found.message);
    const balance = found.robot.balance!;
    expect(balance.state).toBe('leans');
    if (balance.state !== 'leans') return;
    expect(balance.way).toBe('forward');
    expect(balance.onto.what).toBe('the colour sensor');
    const words = balanceWords(balance, DRIVE_BASE);
    expect(words.warn).toBe(true);
    expect(words.text).toContain(
      'nothing ahead of the wheels touches the floor: it would lean forward about',
    );
    expect(words.text).toContain('or put a ball caster under the front.');
  });

  it('leans about the axle until a corner touches the floor', () => {
    // A corner 56 mm ahead and 8.4 mm up, the axle 28 mm up: atan2(−19.6, 56) + asin(28 ÷ 59.33).
    const balance = modelBalance(input([3, 0, 50], [sensor(56), ball(-80)]));
    expect(balance.state).toBe('leans');
    if (balance.state !== 'leans') return;
    const rho = Math.hypot(56, 8.4 - 28);
    const lean = ((Math.atan2(8.4 - 28, 56) + Math.asin(28 / rho)) * 180) / Math.PI;
    expect(balance.onto.leanDeg).toBeCloseTo(lean, 6);
    expect(lean).toBeCloseTo(8.87, 2);
    expect(balance.onto).toMatchObject({ what: 'the colour sensor', xMm: 56, zMm: 8.4 });
    expect(balanceWords(balance, DRIVE_BASE).text).toBe(
      'Its weight is 3 mm ahead of the wheels’ axle and 50 mm up, and nothing ahead of the wheels touches the floor: it would lean forward about 9° onto the colour sensor. Move heavy parts back, or the wheels forward, or put a ball caster under the front.',
    );
  });

  it('a part within the wheels’ radius of the axle never touches the floor', () => {
    const balance = modelBalance(
      input([-10, 0, 40], [{ corners: box([-20, -5, 20], [20, 5, 40]), what: label('hub') }]),
    );
    expect(balance).toMatchObject({ state: 'falls', way: 'backward', past: null });
    expect(balanceWords(balance, DRIVE_BASE).text).toBe(
      'Its weight is 10 mm behind the wheels’ axle and 40 mm up, and nothing behind the wheels reaches the floor, so it would fall over backward. Move heavy parts forward, or the wheels back.',
    );
  });

  it('tips over past what it stands on, or to one side', () => {
    expect(modelBalance(input([-40, 0, 50], [ball(-25)]))).toMatchObject({
      state: 'falls',
      way: 'backward',
      past: { what: 'the ball caster' },
    });
    // 70 mm back the ground between the wheels and a ball 80 mm back is 2 × 7.9 mm wide.
    expect(modelBalance(input([-70, 10, 50], [ball(-80)]))).toMatchObject({
      state: 'falls',
      way: 'left',
    });
    expect(modelBalance(input([-70, 5, 50], [ball(-80)])).state).toBe('stands');
  });

  it('with something on the floor both ways, starting and stopping do not tip it', () => {
    const balance = stands(modelBalance(input([-20, 0, 50], [ball(-80), ball(60), sensor(40)])));
    expect(balance.tips).toBeNull();
    expect(balance.also!.xMm).toBeCloseTo(60, 6);
    expect(balanceWords(balance, DRIVE_BASE)).toEqual({
      warn: false,
      text: 'Its weight is 20 mm behind the wheels’ axle and 50 mm up: it stands on its wheels and the ball caster, with the ball caster on the floor ahead too, so starting and stopping do not tip it.',
    });
  });

  it('warns when the drive base’s own rate is more than half what tips it', () => {
    // 5 mm behind, 50 mm up: 981 mm/s² tips it, 1.34 times the drive base's 733.
    const close = stands(modelBalance(input([-5, 0, 50], [ball(-80), sensor(56)])));
    expect(close.tips!.atMmS2).toBeCloseTo(980.7, 1);
    const words = balanceWords(close, DRIVE_BASE);
    expect(words.warn).toBe(true);
    expect(words.text).toContain(
      'Stopping (or starting backward) at its drive base’s 733 mm/s² does not tip it forward onto the colour sensor, but 981 mm/s² would: less than twice as much',
    );
    // Weight ahead, resting on a ball ahead: starting forward tips it backward.
    const ahead = stands(modelBalance(input([10, 0, 50], [ball(60), sensor(-56)])));
    expect(ahead.tips!.way).toBe('backward');
    expect(balanceWords(ahead, DRIVE_BASE)).toEqual({
      warn: false,
      text: 'Its weight is 10 mm ahead of the wheels’ axle and 50 mm up: it stands on its wheels and the ball caster. Only starting forward (or stopping while backing up) faster than 1961 mm/s² tips it backward onto the colour sensor: 2.6 times its drive base’s 733 mm/s².',
    });
  });

  it('says what parts are, and where the weight is', () => {
    expect(partsWords([label('colour sensor')])).toBe('the colour sensor');
    expect(
      partsWords([
        { kind: 'number', name: '3713' },
        label('colour sensor'),
        { kind: 'submodel', name: 'arm.ldr' },
        label('colour sensor'),
        { kind: 'submodel', name: 'arm.ldr' },
        { kind: 'number', name: '3713' },
      ]),
    ).toBe('the 2 colour sensors, arm.ldr and 2 parts 3713');
    expect(partsWords([{ kind: 'number', name: '3713' }])).toBe('part 3713');
    expect(weightWords({ xMm: 0.01, yMm: 0.5, zMm: 48.26, grams: 1 })).toBe(
      'Its weight is right over the wheels’ axle and 48 mm up',
    );
    expect(weightWords({ xMm: 12.3, yMm: 4.44, zMm: 9.94, grams: 1 })).toBe(
      'Its weight is 12 mm ahead of the wheels’ axle, 4.4 mm to the left and 9.9 mm up',
    );
  });
});
