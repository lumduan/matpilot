import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { autoSpeed } from '../robots/motion';
import { newRobot } from '../robots/profile';
import { readLdraw, type LdrawModel, type Vec3 } from './model';
import { knownPart } from './parts';
import { robotFromModel } from './robot-from-model';
import { gearSpacing, partHoles, shaftConnections, type Through } from './test-connections';
import { realBoxTable } from './test-models';
import { centreOfMass } from './weights';

/**
 * The example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr) as a build (ADR 0020): its claw
 * works when a child builds it, by the holes the LDraw library draws. On 2026-12-01 the
 * maintainer opened it in Studio and saw that its fingers could not turn: their beams had round
 * holes, a thin beam with axle holes locked both axles together, and the motor's axle stopped at
 * its turning hub. On 2026-12-03 the built robot stood on its colour sensors, its ball caster in
 * the air: its weight was 2.4 mm behind the wheels' axle, so it tipped forward.
 */
const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');
const read = readLdraw(text, 'claw-bot.ldr');
if (!read.ok) throw new Error(read.message);
const model: LdrawModel = read.model;
const shafts = shaftConnections(model);
const fingers = (model.placed ?? []).filter((each) => each.depth === 1);
const inFinger = (finger: (typeof fingers)[number], index: number) =>
  index >= finger.first && index < finger.end;
const named = (name: string) => model.parts.flatMap((part, i) => (part.name === name ? [i] : []));
/** Whether a part's own X axis (an axle's) passes through a point. */
const throughPoint = (index: number, point: Vec3) => {
  const { m, t } = model.parts[index]!;
  const d = [m[0], m[3], m[6]] as const;
  const v = [point[0] - t[0], point[1] - t[1], point[2] - t[2]] as const;
  const along = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
  return Math.hypot(v[0] - along * d[0], v[1] - along * d[1], v[2] - along * d[2]) < 0.5;
};

describe('the example claw robot, as a build', () => {
  it('reads the holes from the library: round in a beam, axle holes where its file draws them', () => {
    expect(partHoles('32523').map((hole) => hole.kind)).toEqual(['round', 'round', 'round']);
    // The thin 4-hole liftarm: axle holes at its ends, round ones between.
    const thin = partHoles('32449').map((hole) => `${hole.kind} ${(hole.a[2] + hole.b[2]) / 2}`);
    expect(thin.sort()).toEqual(['axle -30', 'axle 30', 'round -10', 'round 10']);
    // The medium motor's turning hub: an axle hole 20 LDU deep where its shaft comes out.
    const motor = knownPart('54696')!.part;
    if (motor.kind !== 'motor') throw new Error('54696 is not a motor');
    expect(motor.shaft).toEqual({ point: [0, -50, 0], direction: [0, -1, 0] });
    const hub = partHoles('54696').filter((hole) => hole.kind === 'axle');
    expect(hub.map((hole) => [hole.a, hole.b])).toContainEqual([
      [0, -50, 0],
      [0, -30, 0],
    ]);
  });

  it('turns the right finger’s axle by the motor, locked 1 stud into its turning hub', () => {
    const motor = named('54696');
    expect(motor).toHaveLength(1);
    const right = fingers.find((each) => each.name === 'claw-right.ldr')!;
    const axle = shafts.find(
      (s) => s.kind === 'axle' && inFinger(right, s.part) && s.name === '3707',
    );
    expect(axle?.through.find((t) => t.part === motor[0])).toMatchObject({
      how: 'locked',
      from: 0,
      to: 20,
    });
  });

  it('turns every part of each finger with its axle, and the left axle only in round holes', () => {
    for (const finger of fingers) {
      const own = shafts.filter((s) => inFinger(finger, s.part));
      // Its axle: the one through its origin (D4).
      const main = own.find((s) => s.kind === 'axle' && throughPoint(s.part, finger.t))!;
      expect(main, finger.name).toBeDefined();
      // Outside the finger, the axle is locked only in the motor's hub (the right finger), so the
      // two fingers' axles are never held together.
      const outside = main.through.filter((t) => !inFinger(finger, t.part));
      for (const t of outside) {
        expect(t.how === 'turns' || t.name === '54696', `${finger.name}: ${t.name}`).toBe(true);
      }
      // Every part of the finger turns with it: locked on the axle, or on a shaft locked to one.
      const turning = new Set<number>([main.part]);
      for (let grew = true; grew;) {
        grew = false;
        for (const s of own) {
          const locked = s.through.filter((t) => t.how === 'locked' && inFinger(finger, t.part));
          const touches = turning.has(s.part) || locked.some((t) => turning.has(t.part));
          if (!touches) continue;
          for (const index of [s.part, ...locked.map((t) => t.part)]) {
            if (!turning.has(index)) {
              turning.add(index);
              grew = true;
            }
          }
        }
      }
      const parts = Array.from({ length: finger.end - finger.first }, (_, k) => finger.first + k);
      expect(
        parts.filter((index) => !turning.has(index)).map((index) => model.parts[index]!.name),
        finger.name,
      ).toEqual([]);
    }
    const left = fingers.find((each) => each.name === 'claw-left.ldr')!;
    const axle = shafts.find((s) => s.name === '3708' && inFinger(left, s.part))!;
    const held = axle.through.filter((t) => !inFinger(left, t.part));
    // Two cross blocks hold it, 2 studs apart.
    expect(held.map((t) => [t.name, t.how])).toEqual([
      ['32184', 'turns'],
      ['32184', 'turns'],
    ]);
  });

  it('pins the whole robot together: every part held at two places, or locked on an axle', () => {
    // Shafts are axles and pins; the ball sits in the caster's socket, which holds it.
    const isShaft = new Set(shafts.map((s) => s.part));
    const BALL = '52629';
    // Each shaft (an axle pin's two halves together) and the parts it passes through.
    const through = new Map<number, Through[]>();
    for (const s of shafts) through.set(s.part, [...(through.get(s.part) ?? []), ...s.through]);
    const links = new Map<number, Set<number>>();
    const locked = new Set<number>();
    for (const [shaft, list] of through) {
      // A shaft holds a part only when it joins it to another part.
      if (new Set(list.map((t) => t.part)).size < 2) continue;
      for (const t of list) {
        if (!links.has(t.part)) links.set(t.part, new Set());
        links.get(t.part)!.add(shaft);
        if (t.how === 'locked') locked.add(t.part);
      }
    }
    const loose = model.parts.flatMap((part, i) => {
      if (isShaft.has(i) || part.name === BALL) return [];
      const holding = links.get(i)?.size ?? 0;
      return holding >= 2 || locked.has(i) ? [] : [`${part.name}#${i} (${holding})`];
    });
    expect(loose).toEqual([]);
    // And every part, shafts too, is joined to the hub through them.
    const hub = named('45601')[0]!;
    const reached = new Set<number>([hub]);
    for (let grew = true; grew;) {
      grew = false;
      for (const s of shafts) {
        const on = [s.part, ...s.through.map((t) => t.part)];
        if (!on.some((i) => reached.has(i))) continue;
        for (const i of on) {
          if (!reached.has(i)) {
            reached.add(i);
            grew = true;
          }
        }
      }
    }
    const apart = model.parts.flatMap((part, i) =>
      reached.has(i) || part.name === BALL ? [] : [`${part.name}#${i}`],
    );
    expect(apart).toEqual([]);
  });

  it('holds the cross blocks on the motor’s side with axle pins, and meshes the gears', () => {
    const motor = named('54696')[0];
    const pins = shafts.filter((s) => model.parts[s.part]!.name === '43093');
    expect(pins).toHaveLength(8);
    for (const half of pins) {
      expect(half.through.map((t) => [t.name, t.how])).toEqual([
        half.kind === 'pin' ? ['54696', 'pin'] : ['32184', 'locked'],
      ]);
      if (half.kind === 'pin') expect(half.through[0]!.part).toBe(motor);
    }
    // No pin sits in an axle hole anywhere.
    expect(shafts.flatMap((s) => s.through).some((t) => t.how === 'pin in an axle hole')).toBe(
      false,
    );
    const [a, b] = named('94925');
    expect(gearSpacing(model, a!, b!)).toEqual({ across: 40, along: 0, mesh: 40 });
  });

  it('balances: its weight well behind the wheels, ahead of the ball caster, so it never tips forward', () => {
    const table = realBoxTable();
    const found = robotFromModel(model, table);
    if (!found.ok) throw new Error(found.message);
    const { frame } = found.robot;
    const toRobot = (p: Vec3) => {
      const v: Vec3 = [p[0] - frame.origin[0], p[1] - frame.origin[1], p[2] - frame.origin[2]];
      const along = (d: Vec3) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      return { ahead: along(frame.forward) * 0.4, up: (along(frame.up) + frame.floor) * 0.4 };
    };
    const centre = centreOfMass(model, table)!;
    expect(centre.grams).toBeCloseTo(found.robot.weight.grams, 6);
    const weight = toRobot(centre.point);
    const ball = toRobot(model.parts[named('52629')[0]!]!.t);
    // It stands on its wheels and the caster's ball, whose middle is its radius (9.6 mm) up.
    expect(ball.up).toBeCloseTo(24 * 0.4, 6);
    // Its weight is 21 mm behind the axle and 59 mm ahead of the ball (it was 2.4 mm behind).
    expect(weight.ahead).toBeCloseTo(-21.0, 1);
    expect(weight.ahead - ball.ahead).toBeGreaterThan(50);
    // Stopping tips it forward only when slowing down faster than g × 21 ÷ its height (49.6 mm):
    // about 4.1 m/s², over five times the drive base's own 733 mm/s² (../robots/motion.ts). At
    // 2.4 mm behind, every stop at that rate tipped it onto its colour sensors (481 mm/s² did).
    const robot = newRobot();
    const speed = autoSpeed({
      ...robot,
      wheels: { ...robot.wheels, diameterMm: 56, trackMm: 112 },
      drive: { ...robot.drive, motor: 'spike-large' },
    });
    expect(speed.straightAccelerationMmS2).toBeCloseTo(733, 0);
    expect(weight.up).toBeCloseTo(49.6, 1);
    const tipsAt = (9810 * -weight.ahead) / weight.up;
    expect(tipsAt / speed.straightAccelerationMmS2).toBeGreaterThan(5);
  });
});
