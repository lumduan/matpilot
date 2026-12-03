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

/**
 * The example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr) as a build (ADR 0020): its claw
 * works when a child builds it, by the holes the LDraw library draws. On 2026-12-01 the
 * maintainer opened it in Studio and saw that its fingers could not turn: their beams had round
 * holes, a thin beam with axle holes locked both axles together, and the motor's axle stopped at
 * its turning hub. On 2026-12-03 the built robot stood on its colour sensors, its ball caster in
 * the air: its weight was 2.4 mm behind the wheels' axle, so it tipped forward. Later the same day
 * the maintainer found it would not stay together on the mat: the hub was pinned along one row
 * only, so its front could rock; the claw motor hung from one beam on its right side; and the
 * right finger's axle could slide down out of the motor until the gears no longer met.
 */
const fixture = (name: string): LdrawModel => {
  const file = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8');
  const found = readLdraw(file, 'claw-bot.ldr');
  if (!found.ok) throw new Error(found.message);
  return found.model;
};
const model: LdrawModel = fixture('claw-bot.ldr');
/** The robot as it was until that day (claw-bot-tipped.ldr has the same hub and claw). */
const before: LdrawModel = fixture('claw-bot-tipped.ldr');
const shafts = shaftConnections(model);
const fingers = (model.placed ?? []).filter((each) => each.depth === 1);
const inFinger = (finger: (typeof fingers)[number], index: number) =>
  index >= finger.first && index < finger.end;
const namedIn = (of: LdrawModel, name: string) =>
  of.parts.flatMap((part, i) => (part.name === name ? [i] : []));
const named = (name: string) => namedIn(model, name);
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

/**
 * Where the pins and axles that hold a part to the rest of the robot pass through it: those that
 * also pass through a part still joined to the frame when this one is taken away. A hole in a
 * motor's turning hub turns with it, so it holds nothing.
 */
function holdingPoints(of: LdrawModel, index: number): Vec3[] {
  const all = shaftConnections(of);
  const holds = (t: Through) => !t.hub && t.part !== index;
  const joined = new Set<number>(namedIn(of, '39790'));
  for (let grew = true; grew;) {
    grew = false;
    for (const s of all) {
      if (s.part === index) continue;
      const on = [s.part, ...s.through.filter(holds).map((t) => t.part)];
      if (!on.some((i) => joined.has(i))) continue;
      for (const i of on) {
        if (!joined.has(i)) {
          joined.add(i);
          grew = true;
        }
      }
    }
  }
  return all.flatMap((s) => {
    const mine = s.through.find((t) => t.part === index && !t.hub);
    const others = [s.part, ...s.through.filter(holds).map((t) => t.part)];
    if (!mine || !others.some((i) => joined.has(i))) return [];
    const d = sub(s.b, s.a);
    const k = (mine.from + mine.to) / 2 / size(d);
    return [[s.a[0] + d[0] * k, s.a[1] + d[1] * k, s.a[2] + d[2] * k] as Vec3];
  });
}

/** Whether points lie on one straight line (within 1 LDU): a part held only there can rock. */
function onOneLine(points: readonly Vec3[]): boolean {
  if (points.length < 3) return true;
  const p = points[0]!;
  const q = points.reduce((far, r) => (size(sub(r, p)) > size(sub(far, p)) ? r : far), p);
  const d = sub(q, p);
  if (size(d) < 1) return true;
  return points.every((r) => {
    const v = sub(r, p);
    const along = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (size(d) * size(d));
    return size(sub(v, [d[0] * along, d[1] * along, d[2] * along])) < 1;
  });
}

/**
 * A finger's own axle (the one through its origin, D4): the parts outside the finger that hold
 * it, and whether a part locked on it meets one of them face to face on each side, so the axle
 * cannot slide either way along itself.
 */
function fingerAxle(of: LdrawModel, name: string) {
  const all = shaftConnections(of);
  const finger = (of.placed ?? []).find((each) => each.depth === 1 && each.name === name)!;
  const inside = (index: number) => index >= finger.first && index < finger.end;
  const axle = all.find((s) => {
    if (s.kind !== 'axle' || !inside(s.part)) return false;
    const { m, t } = of.parts[s.part]!;
    const v = sub(finger.t, t);
    const along = v[0] * m[0] + v[1] * m[3] + v[2] * m[6];
    return size(sub(v, [m[0] * along, m[3] * along, m[6] * along])) < 0.5;
  })!;
  const holders = axle.through.filter((t) => !inside(t.part));
  const locked = axle.through.filter((t) => inside(t.part) && t.how === 'locked');
  const meets = (a: number, b: number) => Math.abs(a - b) < 1;
  return {
    holders: holders.map((t) => of.parts[t.part]!.name),
    // Along the axle from its −X end: a locked part just before a holder stops it moving on, one
    // just after a holder stops it moving back.
    stopped: {
      on: locked.some((l) => holders.some((h) => meets(l.to, h.from))),
      back: locked.some((l) => holders.some((h) => meets(l.from, h.to))),
    },
    apartLdu: Math.max(...holders.map((t) => t.to)) - Math.min(...holders.map((t) => t.from)),
  };
}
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
    const axle = shafts.find((s) => s.name === '44294' && inFinger(left, s.part))!;
    const held = axle.through.filter((t) => !inFinger(left, t.part));
    // The left front beam and the beam under the gears hold it, 2 studs apart.
    expect(held.map((t) => [t.name, t.how])).toEqual([
      ['41239', 'turns'],
      ['32523', 'turns'],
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

  it('holds the hub and the motors on pins along more than one line, not like a hinge', () => {
    // Before: the hub on one row of four pins at the frame's back, and the claw motor on two pins
    // in a beam on its right side. Each could rock about the line through its pins.
    expect(onOneLine(holdingPoints(before, namedIn(before, '45601')[0]!))).toBe(true);
    expect(onOneLine(holdingPoints(before, namedIn(before, '54696')[0]!))).toBe(true);
    for (const name of ['45601', '54675', '54696']) {
      for (const index of named(name)) {
        expect(onOneLine(holdingPoints(model, index)), `${name}#${index}`).toBe(false);
      }
    }
    // The hub: four long pins through the beam across the frame's back, and two pins in the two
    // front beams pinned to the frame's front, 200 LDU (80 mm) ahead.
    const hub = holdingPoints(model, named('45601')[0]!);
    expect(new Set(hub.map((point) => Math.round(point[2])))).toEqual(new Set([140, -60]));
    // The claw motor: two pins in its right side, one from its back into the hub's front, and one
    // in its top through the L-shaped beam into the hub's top: three directions.
    const motor = holdingPoints(model, named('54696')[0]!);
    expect(motor).toHaveLength(4);
  });

  it('holds each finger’s axle in two places, and stops it sliding either way along itself', () => {
    // Before: the right finger's axle was held only by the motor's turning hub, with nothing
    // under it, so it could slide down out of the hub until the gears no longer met.
    const was = fingerAxle(before, 'claw-right.ldr');
    expect(was.holders).toEqual(['54696']);
    expect(was.stopped).toEqual({ on: false, back: true });
    // Now: the right one in the motor's hub and the beam under the gears, its bush against the
    // motor and its gear on that beam; the left one in the left front beam and the beam under
    // the gears, its gear between the two.
    expect(fingerAxle(model, 'claw-right.ldr')).toEqual({
      holders: ['54696', '32523'],
      stopped: { on: true, back: true },
      apartLdu: 80,
    });
    expect(fingerAxle(model, 'claw-left.ldr')).toEqual({
      holders: ['41239', '32523'],
      stopped: { on: true, back: true },
      apartLdu: 60,
    });
  });

  it('meshes the gears, with no pin in an axle hole', () => {
    // No pin sits in an axle hole anywhere.
    expect(shafts.flatMap((s) => s.through).some((t) => t.how === 'pin in an axle hole')).toBe(
      false,
    );
    const [a, b] = named('94925');
    expect(gearSpacing(model, a!, b!)).toEqual({ across: 40, along: 0, mesh: 40 });
  });

  it('balances: its weight well behind the wheels, ahead of the ball caster, so it never tips forward', () => {
    // How the Robots page sees it (./balance.ts; balance.test.ts has the words it shows).
    const found = robotFromModel(model, realBoxTable());
    if (!found.ok) throw new Error(found.message);
    const balance = found.robot.balance;
    if (balance?.state !== 'stands') throw new Error(`it ${balance?.state ?? 'has no weight'}`);
    const { weight, on, tips } = balance;
    expect(weight.grams).toBeCloseTo(found.robot.weight.grams, 6);
    // It stands on its wheels and the caster's ball, which touches the floor 80 mm behind them.
    expect(on.what).toBe('the ball caster');
    expect(on.xMm).toBeCloseTo(-80, 6);
    expect(named('52629')).toHaveLength(1);
    // Its weight is 21 mm behind the axle and 59 mm ahead of the ball (it was 2.4 mm behind).
    expect(weight.xMm).toBeCloseTo(-21.3, 1);
    expect(weight.xMm - on.xMm).toBeGreaterThan(50);
    // Stopping tips it forward only when slowing down faster than g × 21 ÷ its height (52.4 mm,
    // with the hub on its beams): about 4.0 m/s², over five times the drive base's own 733 mm/s²
    // (../robots/motion.ts). At 2.4 mm behind, every stop at that rate tipped it onto its colour
    // sensors (481 mm/s² did).
    const robot = newRobot();
    const speed = autoSpeed({
      ...robot,
      wheels: { ...robot.wheels, diameterMm: 56, trackMm: 112 },
      drive: { ...robot.drive, motor: 'spike-large' },
    });
    expect(speed.straightAccelerationMmS2).toBeCloseTo(733, 0);
    expect(weight.zMm).toBeCloseTo(52.4, 1);
    expect(tips!.way).toBe('forward');
    expect(tips!.atMmS2 / speed.straightAccelerationMmS2).toBeGreaterThan(5);
  });
});
