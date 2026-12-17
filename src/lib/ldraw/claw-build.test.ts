import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { autoSpeed } from '../robots/motion';
import { newRobot } from '../robots/profile';
import { readLdraw, type LdrawModel, type Vec3 } from './model';
import { BEAM_ARMS } from './moving';
import { knownPart, partBox } from './parts';
import { robotFromModel } from './robot-from-model';
import { pinOrder } from './test-build-order';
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
 *
 * On 2026-12-17 the maintainer built it from its printed guide. The beam under each gear hung on
 * one long pin and swung about it, so the axles spread and the gears slipped; and the robot used
 * parts the LEGO Education SPIKE Prime set (45678) does not have. Their rule since: it is built
 * mainly from that set's parts. It is now, in the set's colours and within its counts, but for the
 * claw's two 16-tooth gears (their decision the same day: "the gears are not hard to find"). Each
 * finger is their design, a 2-hole beam and an L-shaped beam joined by a pin; each axle turns
 * below the gears in a 5-hole beam on two long pins; and every pin can go in when its step comes.
 */
const fixture = (name: string): LdrawModel => {
  const file = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', name), 'utf8');
  const found = readLdraw(file, 'claw-bot.ldr');
  if (!found.ok) throw new Error(found.message);
  return found.model;
};
const model: LdrawModel = fixture('claw-bot.ldr');
/**
 * The LEGO Education SPIKE Prime set (45678): how many of each part it has, and their colour, for
 * the parts these robots use but the electronics (LEGO's Element Overview sheet for the set, as
 * the maintainer passed it on, 2026-12-17). `null`: a colour the sheet's list did not give.
 */
const SPIKE_PRIME: Readonly<Record<string, { count: number; colour: number | null }>> = {
  '2780': { count: 72, colour: 0 }, // Connector peg w/friction, black
  '6558': { count: 10, colour: 1 }, // Connector peg w/friction 3m, blue
  '3713': { count: 10, colour: null }, // Bush for cross axle
  '44294': { count: 4, colour: 14 }, // Cross axle 7m, yellow
  '3707': { count: 4, colour: 0 }, // Cross axle 8m, black
  '60483': { count: 4, colour: 322 }, // Technic 2m beam w/cross hole, azure
  '32523': { count: 6, colour: 14 }, // Technic 3m beam, yellow
  '32316': { count: 4, colour: 26 }, // Technic 5m beam, magenta
  '40490': { count: 4, colour: 0 }, // Technic 9m beam, black
  '32525': { count: 4, colour: 26 }, // Technic 11m beam, magenta
  '41239': { count: 4, colour: 322 }, // Technic 13m beam, azure
  '32526': { count: 4, colour: 322 }, // Technic ang. beam 3x5 90 deg., azure
  '39790': { count: 2, colour: 322 }, // Technic frame 11x15, azure
  '39367p01': { count: 4, colour: null }, // Wheel 56
  '39370': { count: 1, colour: null }, // Ball cup
  '52629': { count: 1, colour: null }, // Ball
};
/** The hub, the motors and the sensors (the second large motor and colour sensor: set 45681). */
const ELECTRONICS = new Set(['45601', '54675', '54696', '37308', '37316']);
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
/** The middle of a hole, from its two ends. */
const scaleHalf = (a: Vec3, b: Vec3): Vec3 => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
  (a[2] + b[2]) / 2,
];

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
    // Each finger's 2-hole beam: an axle hole at its origin, a round hole a stud along its Z.
    const two = partHoles('60483').map((hole) => `${hole.kind} ${(hole.a[2] + hole.b[2]) / 2}`);
    expect(two).toEqual(['axle 0', 'round 20']);
    // Each finger's L-shaped beam (3 x 5, bent 90): round holes only, five along its Z and two
    // more along its X from the bend at z = 80.
    const ell = partHoles('32526').map((hole) => scaleHalf(hole.a, hole.b));
    expect(new Set(partHoles('32526').map((hole) => hole.kind))).toEqual(new Set(['round']));
    expect(ell.map(([x, , z]) => `${x},${z}`).sort()).toEqual(
      ['0,0', '0,20', '0,40', '0,60', '0,80', '20,80', '40,80'].sort(),
    );
    // The physics takes it as a box along each arm (./moving.ts), each round its row of holes
    // (half a beam's width, 9 LDU, round them; a stud, 20 LDU, thick), not one box filling the
    // corner between the arms, where a finger holds what it grips. Together they reach as far as
    // the part's box in the size table.
    const around = (run: Vec3[]) => ({
      min: [Math.min(...run.map((c) => c[0])) - 9, -10, Math.min(...run.map((c) => c[2])) - 9],
      max: [Math.max(...run.map((c) => c[0])) + 9, 10, Math.max(...run.map((c) => c[2])) + 9],
    });
    const arms = BEAM_ARMS['32526']!;
    expect(arms).toEqual([
      around(ell.filter((c) => c[0] === 0)),
      around(ell.filter((c) => c[2] === 80)),
    ]);
    const whole = partBox('32526', realBoxTable())!;
    expect([0, 1, 2].map((k) => Math.min(...arms.map((arm) => arm.min[k]!)))).toEqual([
      ...whole.min,
    ]);
    expect([0, 1, 2].map((k) => Math.max(...arms.map((arm) => arm.max[k]!)))).toEqual([
      ...whole.max,
    ]);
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
      // Every part of the finger turns with it: locked on the axle, or on a shaft locked to one;
      // a pin goes with the part it is in; and a part on two shafts that turn, at two places,
      // turns with them: the L-shaped beam, its short arm's end on the axle and its middle hole
      // on the pin in the 2-hole beam.
      const parts = Array.from({ length: finger.end - finger.first }, (_, k) => finger.first + k);
      const turning = new Set<number>([main.part]);
      const turns = (index: number) => !turning.has(index) && Boolean(turning.add(index));
      for (let grew = true; grew;) {
        grew = false;
        for (const s of own) {
          const locked = s.through.filter((t) => t.how === 'locked' && inFinger(finger, t.part));
          if (turning.has(s.part) || locked.some((t) => turning.has(t.part))) {
            for (const index of [s.part, ...locked.map((t) => t.part)]) grew = turns(index) || grew;
          }
          if (s.kind === 'pin' && s.through.some((t) => turning.has(t.part))) {
            grew = turns(s.part) || grew;
          }
        }
        for (const index of parts) {
          const on = own.filter(
            (s) => turning.has(s.part) && s.through.some((t) => t.part === index),
          );
          if (on.length >= 2) grew = turns(index) || grew;
        }
      }
      expect(
        parts.filter((index) => !turning.has(index)).map((index) => model.parts[index]!.name),
        finger.name,
      ).toEqual([]);
    }
    const left = fingers.find((each) => each.name === 'claw-left.ldr')!;
    const axle = shafts.find((s) => s.name === '44294' && inFinger(left, s.part))!;
    const held = axle.through.filter((t) => !inFinger(left, t.part));
    // The left 13-hole beam above the gear and the left 5-hole beam under it hold it.
    expect(held.map((t) => [t.name, t.how])).toEqual([
      ['41239', 'turns'],
      ['32316', 'turns'],
    ]);
  });

  it('pins the whole robot together: every part held at two places, or locked on an axle', () => {
    // Shafts are axles and pins; the ball sits in the caster's socket, which holds it.
    const isShaft = new Set(shafts.map((s) => s.part));
    const BALL = '52629';
    // Each shaft (an axle pin's two halves together) and the parts it passes through.
    const through = new Map<number, Through[]>();
    for (const s of shafts) through.set(s.part, [...(through.get(s.part) ?? []), ...s.through]);
    // A finger's axle turns, so it holds nothing outside the finger in place: on 2026-12-17 a
    // beam on one long pin, with a claw axle through its other end, swung about the pin.
    const fingerOf = (index: number) => fingers.find((finger) => inFinger(finger, index));
    const links = new Map<number, Set<number>>();
    const locked = new Set<number>();
    for (const [shaft, list] of through) {
      // A shaft holds a part only when it joins it to another part.
      if (new Set(list.map((t) => t.part)).size < 2) continue;
      const turning = shafts.some((s) => s.part === shaft && s.kind === 'axle') && fingerOf(shaft);
      for (const t of list) {
        if (turning && fingerOf(t.part) !== turning) continue;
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
    // The hub: two long pins through the beam across the frame's back into the frame and two pins
    // in that beam, and two pins in the two front beams pinned to the frame's front, 200 LDU
    // (80 mm) ahead.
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
    // Now: the right one in the motor's hub and the right 5-hole beam under the gears, its bush
    // against the motor and its gear on that beam; the left one in the left 13-hole beam and the
    // left 5-hole beam, its gear between the two.
    expect(fingerAxle(model, 'claw-right.ldr')).toEqual({
      holders: ['54696', '32316'],
      stopped: { on: true, back: true },
      apartLdu: 80,
    });
    expect(fingerAxle(model, 'claw-left.ldr')).toEqual({
      holders: ['41239', '32316'],
      stopped: { on: true, back: true },
      apartLdu: 60,
    });
  });

  it('holds the claw’s axles under the gears in two beams that cannot swing, tied together', () => {
    // On 2026-12-17 each axle turned under its gear in a 3-hole beam that hung on one long pin:
    // the beam swung about the pin, the axles spread, and the gears slipped. Now each turns in a
    // 5-hole beam on two long pins from the 13-hole beam above, so it cannot turn about either;
    // and a 3-hole beam across, on a pin into each, ties the two 5-hole beams together.
    const pinsInto = (index: number) =>
      shafts.filter((s) => s.kind === 'pin' && s.through.some((t) => t.part === index));
    const under = fingers.map((finger) => {
      const axle = shafts.find(
        (s) => s.kind === 'axle' && inFinger(finger, s.part) && throughPoint(s.part, finger.t),
      )!;
      return axle.through.find((t) => t.name === '32316')!.part;
    });
    expect(new Set(under).size).toBe(2);
    const [across, ...more] = named('32523');
    expect(more).toEqual([]);
    for (const beam of under) {
      const pins = pinsInto(beam);
      expect(pins.map((s) => s.name).sort()).toEqual(['2780', '6558', '6558']);
      const others = (pin: (typeof pins)[number]) =>
        pin.through.filter((t) => t.part !== beam).map((t) => model.parts[t.part]!.name);
      expect(pins.map(others).sort()).toEqual([['32523'], ['41239'], ['41239']]);
      // Its two long pins are a stud apart along it, so neither is a hinge.
      const [a, b] = pins.filter((pin) => pin.name === '6558');
      expect(size(sub(a!.a, b!.a))).toBeCloseTo(20, 6);
    }
    expect(
      pinsInto(across!).map((pin) => pin.through.map((t) => t.part).filter((i) => i !== across)),
    ).toEqual(under.map((beam) => [beam]));
    // The two axles turn 2 studs (40 LDU) apart above the gears and below them.
    const [right, left] = fingers.map((finger) =>
      shafts.find(
        (s) => s.kind === 'axle' && inFinger(finger, s.part) && throughPoint(s.part, finger.t),
      )!,
    );
    expect(Math.abs(right!.a[0] - left!.a[0])).toBe(40);
    expect(right!.a[2]).toBe(left!.a[2]);
    expect(right!.a[0] - right!.b[0]).toBe(0);
    expect(left!.a[0] - left!.b[0]).toBe(0);
  });

  it('lets every pin go in when its step comes, from the end it goes in by', () => {
    // The maintainer's rule (2026-12-17): every pin goes in, in the order of the steps, past the
    // parts already built (./test-build-order.ts says how that is checked).
    expect(pinOrder(model).filter((each) => !each.ok)).toEqual([]);
    // The pin that holds the claw motor's back joins two holes a stud deep, in the hub's front
    // and in the end of the motor, each closed behind: it cannot go in once both are there. It
    // goes in with the motor: into the motor's hole first, then the motor slides back so it
    // goes into the hub (the check sees the same move: the pin into the hub, the motor onto it).
    const hub = named('45601')[0]!;
    const motor = named('54696')[0]!;
    const back = shafts.find(
      (s) =>
        s.kind === 'pin' &&
        s.through.some((t) => t.part === hub) &&
        s.through.some((t) => t.part === motor),
    )!;
    expect(back.part).toBe(motor - 1);
    expect(pinOrder(model).find((each) => each.pin === back.part)).toMatchObject({ ok: true });
    // The check sees a part put on after the pins through it, past their collars: the guide of
    // 2026-12-17 had the long pins into the frame's back before the 11-hole beam they go through.
    const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');
    const beam = text.split('\n').find((line) => / 0 -150 140 .* 32525\.dat$/.test(line))!;
    const pins = text.split('\n').filter((line) => / -150 140 .* 6558\.dat$/.test(line));
    expect(pins).toHaveLength(2);
    const late = readLdraw(
      text.replace(`${beam}\n`, '').replace(pins[1]!, `${pins[1]!}\n${beam}`),
      'late.ldr',
    );
    if (!late.ok) throw new Error(late.message);
    expect(
      pinOrder(late.model)
        .filter((each) => !each.ok)
        .map((each) => each.name),
    ).toEqual(['6558', '6558']);
  });

  it('is built from the SPIKE Prime set’s parts, in its colours, within its counts, but for two gears', () => {
    for (const each of [model, fixture('claw-bot-parking.ldr')]) {
      const used = new Map<string, { count: number; colours: Set<number> }>();
      for (const part of each.parts) {
        const was = used.get(part.name) ?? { count: 0, colours: new Set<number>() };
        used.set(part.name, { count: was.count + 1, colours: was.colours.add(part.colour) });
      }
      const outside = [...used].filter(([name]) => !SPIKE_PRIME[name] && !ELECTRONICS.has(name));
      // The claw's two 16-tooth gears (the maintainer's decision, 2026-12-17).
      expect(outside.map(([name, { count }]) => [name, count])).toEqual([['94925', 2]]);
      for (const [name, { count, colours }] of used) {
        const set = SPIKE_PRIME[name];
        if (!set) continue;
        expect(count, name).toBeLessThanOrEqual(set.count);
        if (set.colour !== null) expect([...colours], name).toEqual([set.colour]);
      }
    }
    // Ten long pins in the set; the robot uses nine.
    expect(named('6558')).toHaveLength(9);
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
    // Its weight is 20 mm behind the axle and 60 mm ahead of the ball (it was 2.4 mm behind; 21.3
    // mm before the claw was rebuilt from the SPIKE Prime set's parts on 2026-12-17).
    expect(weight.xMm).toBeCloseTo(-20.4, 1);
    expect(weight.xMm - on.xMm).toBeGreaterThan(50);
    // Stopping tips it forward only when slowing down faster than g × 20.4 ÷ its height (52.2 mm,
    // with the hub on its beams): about 3.8 m/s², over five times the drive base's own 733 mm/s²
    // (../robots/motion.ts). At 2.4 mm behind, every stop at that rate tipped it onto its colour
    // sensors (481 mm/s² did).
    const robot = newRobot();
    const speed = autoSpeed({
      ...robot,
      wheels: { ...robot.wheels, diameterMm: 56, trackMm: 112 },
      drive: { ...robot.drive, motor: 'spike-large' },
    });
    expect(speed.straightAccelerationMmS2).toBeCloseTo(733, 0);
    expect(weight.zMm).toBeCloseTo(52.2, 1);
    expect(tips!.way).toBe('forward');
    expect(tips!.atMmS2 / speed.straightAccelerationMmS2).toBeGreaterThan(5);
  });
});
