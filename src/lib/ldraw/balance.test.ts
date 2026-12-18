import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { autoSpeed } from '../robots/motion';
import { newRobot } from '../robots/profile';
import {
  balanceNote,
  GRAVITY_MM_S2,
  LOAD_LIMITS,
  modelBalance,
  partsWords,
  readLoad,
  spinRateLimit,
  supportMargin,
  supportOf,
  tipAcceleration,
  turnPush,
  turnSpeedLimit,
  weightWords,
  withLoad,
  type BalanceInput,
  type Load,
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
/** How fast the example robot's drive base drives: 56 mm wheels, 112 mm track, large motors. */
const robot = newRobot();
const SPEED = autoSpeed({
  ...robot,
  wheels: { ...robot.wheels, diameterMm: 56, trackMm: 112 },
  drive: { ...robot.drive, motor: 'spike-large' },
});
const DRIVE_BASE = SPEED.straightAccelerationMmS2;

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
const words = (balance: ModelBalance, load: Load | null = null, locale: 'en' | 'th' = 'en') =>
  balanceNote(balance, SPEED, { load, locale });

describe('where a robot made from a LEGO model stands, and what tips it', () => {
  it('the example robot: on its wheels and its ball caster, and only a hard stop tips it', () => {
    const found = fixture('claw-bot.ldr');
    const balance = stands(found.balance!);
    // Its weight: the parts' published weights at the middle of each box (./weights.ts).
    expect(balance.weight.grams).toBeCloseTo(found.weight.grams, 6);
    expect(balance.weight.grams).toBeCloseTo(471.6, 1);
    expect(balance.weight.xMm).toBeCloseTo(-20.4, 1);
    expect(balance.weight.yMm).toBeCloseTo(-1.3, 1);
    expect(balance.weight.zMm).toBeCloseTo(52.2, 1);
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
    const note = words(balance);
    expect(note.warn).toBe(false);
    expect(note.text).toBe(
      'Its weight is 20 mm behind the wheels’ axle, 1.3 mm to the right and 52 mm up: it stands on its wheels and the ball caster.',
    );
    expect(note.lines.map((line) => [line.kind, line.warn, line.text])).toEqual([
      [
        'stop',
        false,
        'Stopping (or starting backward): 3837 mm/s² tips it forward onto claw-right.ldr and claw-left.ldr, 5.2 times its drive base’s 733 mm/s².',
      ],
      [
        'start',
        false,
        'Starting forward (or stopping while backing up): 10879 mm/s² tips it backward over the ball caster, 14.8 times its drive base’s 733 mm/s².',
      ],
      [
        'turn',
        false,
        'Turning: driving at 195 mm/s while turning at 167°/s (a turn of 67 mm radius) pushes its weight at 605 mm/s²; 7241 mm/s² would tip it over to the right, 11.9 times as much.',
      ],
    ]);
  });

  it('the example robot as the maintainer built it on 2026-12-03: every stop tips it forward', () => {
    // Its drive module 4 studs further back (PR #85). The real robot leant forward onto its
    // colour sensors even standing still; the boxes say that every stop tips it.
    const found = fixture('claw-bot-tipped.ldr');
    const balance = stands(found.balance!);
    expect(balance.weight.xMm).toBeCloseTo(-2.4, 1);
    expect(balance.tips!.atMmS2).toBeCloseTo(480, 0);
    const note = words(balance);
    expect(note.warn).toBe(true);
    expect(note.lines[0]).toEqual({
      kind: 'stop',
      warn: true,
      text: 'Stopping (or starting backward) tips it forward onto claw-right.ldr and claw-left.ldr every time: 480 mm/s² tips it, and its drive base slows down at 733 mm/s².',
    });
    expect(note.lines.at(-1)).toEqual({
      kind: 'help',
      warn: true,
      text: 'What helps: Move heavy parts back, or the wheels forward. Stop more gently: below 240 mm/s², half of what tips it (in Python, robot.settings(straight_acceleration=240)).',
    });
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
    const note = words(balance);
    expect(note.warn).toBe(true);
    expect(note.lines).toEqual([]);
    expect(note.text).toContain(
      'nothing ahead of the wheels touches the floor: it would lean forward about',
    );
    expect(note.text).toContain('or put a ball caster under the front.');
    // No caster found: a load does not make it stand, and there is nothing to work a limit out
    // from; a load behind the axle makes it lean the other way, onto what is behind.
    const loaded = modelBalance(
      withLoad(found.robot.balanceInput!, { grams: 50, aheadMm: 60, upMm: 30, leftMm: 0 }),
    );
    expect(loaded).toMatchObject({ state: 'leans', way: 'forward' });
    const behind = modelBalance(
      withLoad(found.robot.balanceInput!, { grams: 400, aheadMm: -120, upMm: 30, leftMm: 0 }),
    );
    expect(behind.state === 'leans' || behind.state === 'falls').toBe(true);
    expect(behind).toMatchObject({ way: 'backward' });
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
    expect(words(balance).text).toBe(
      'Its weight is 3 mm ahead of the wheels’ axle and 50 mm up, and nothing ahead of the wheels touches the floor: it would lean forward about 9° onto the colour sensor. Move heavy parts back, or the wheels forward, or put a ball caster under the front.',
    );
    expect(words(balance, null, 'th').text).toBe(
      'จุดศูนย์ถ่วงของหุ่นอยู่หน้าเพลาล้อ 3 มม. สูงจากพื้น 50 มม. และข้างหน้าล้อไม่มีอะไรแตะพื้น หุ่นจะเอียงไปข้างหน้าราว 9° ไปพิง เซนเซอร์สี ย้ายชิ้นที่หนักไปข้างหลัง หรือย้ายล้อไปข้างหน้า หรือใส่ล้อลูกบอลไว้ใต้ด้านหน้า',
    );
  });

  it('a part within the wheels’ radius of the axle never touches the floor', () => {
    const balance = modelBalance(
      input([-10, 0, 40], [{ corners: box([-20, -5, 20], [20, 5, 40]), what: label('hub') }]),
    );
    expect(balance).toMatchObject({ state: 'falls', way: 'backward', past: null });
    expect(words(balance).text).toBe(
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

  it('with something on the floor both ways, it tips forward only over what is ahead', () => {
    const balance = stands(modelBalance(input([-20, 0, 50], [ball(-80), ball(60), sensor(40)])));
    expect(balance.tips).toBeNull();
    expect(balance.also!.xMm).toBeCloseTo(60, 6);
    // Stopping moves the point under its weight forward, over the wheels' line to the ball
    // ahead: 80 mm, so g × 80 ÷ 50.
    expect(balance.limits.forward.atMmS2).toBeCloseTo((GRAVITY_MM_S2 * 80) / 50, 6);
    const note = words(balance);
    expect(note.warn).toBe(false);
    expect(note.text).toBe(
      'Its weight is 20 mm behind the wheels’ axle and 50 mm up: it stands on its wheels and the ball caster, with the ball caster on the floor ahead too.',
    );
    expect(note.lines[0]!.text).toBe(
      'Stopping (or starting backward): 15691 mm/s² tips it forward over the ball caster, 21.4 times its drive base’s 733 mm/s².',
    );
  });

  it('warns when the drive base’s own rate is more than half what tips it', () => {
    // 5 mm behind, 50 mm up: 981 mm/s² tips it, 1.34 times the drive base's 733.
    const close = stands(modelBalance(input([-5, 0, 50], [ball(-80), sensor(56)])));
    expect(close.tips!.atMmS2).toBeCloseTo(980.7, 1);
    const note = words(close);
    expect(note.warn).toBe(true);
    expect(note.lines[0]!.text).toBe(
      'Stopping (or starting backward) at its drive base’s 733 mm/s² does not tip it forward onto the colour sensor, but 981 mm/s² would: less than twice as much, and cables and the real parts move the weight a few millimetres. Try it on the floor.',
    );
    expect(note.lines.at(-1)!.text).toBe(
      'What helps: Move heavy parts back, or the wheels forward. Stop more gently: below 490 mm/s², half of what tips it (in Python, robot.settings(straight_acceleration=490)).',
    );
    // Weight ahead, resting on a ball ahead: starting forward tips it backward.
    const ahead = stands(modelBalance(input([10, 0, 50], [ball(60), sensor(-56)])));
    expect(ahead.tips!.way).toBe('backward');
    expect(words(ahead).lines[1]).toEqual({
      kind: 'start',
      warn: false,
      text: 'Starting forward (or stopping while backing up): 1961 mm/s² tips it backward onto the colour sensor, 2.6 times its drive base’s 733 mm/s².',
    });
  });

  it('says what parts are, and where the weight is, in English and Thai', () => {
    expect(partsWords([label('colour sensor')])).toBe('the colour sensor');
    const many = [
      { kind: 'number', name: '3713' },
      label('colour sensor'),
      { kind: 'submodel', name: 'arm.ldr' },
      label('colour sensor'),
      { kind: 'submodel', name: 'arm.ldr' },
      { kind: 'number', name: '3713' },
    ] as const;
    expect(partsWords(many)).toBe('the 2 colour sensors, arm.ldr and 2 parts 3713');
    expect(partsWords(many, 'th')).toBe('เซนเซอร์สี 2 ชิ้น arm.ldr และ ชิ้นส่วน 3713 2 ชิ้น');
    expect(partsWords([{ kind: 'number', name: '3713' }])).toBe('part 3713');
    expect(partsWords([label('ball caster')], 'th')).toBe('ล้อลูกบอล');
    expect(weightWords({ xMm: 0.01, yMm: 0.5, zMm: 48.26, grams: 1 })).toBe(
      'Its weight is right over the wheels’ axle and 48 mm up',
    );
    expect(weightWords({ xMm: 12.3, yMm: 4.44, zMm: 9.94, grams: 1 })).toBe(
      'Its weight is 12 mm ahead of the wheels’ axle, 4.4 mm to the left and 9.9 mm up',
    );
    expect(weightWords({ xMm: -12.3, yMm: -4.44, zMm: 50, grams: 621.4 }, 'en', true)).toBe(
      'With the load, 621 g in all, its weight is 12 mm behind the wheels’ axle, 4.4 mm to the right and 50 mm up',
    );
    expect(weightWords({ xMm: -12.3, yMm: -4.44, zMm: 50, grams: 621.4 }, 'th', true)).toBe(
      'เมื่อถือของ (หนักรวม 621 กรัม) จุดศูนย์ถ่วงของหุ่นอยู่หลังเพลาล้อ 12 มม. ค่อนไปทางขวา 4.4 มม. สูงจากพื้น 50 มม.',
    );
  });
});

/**
 * The research report of 2026-12-18 (/mnt/downloads/matpilot/research/carrying-physics-2026-12-18/,
 * report.md section 3.1, `tipcheck.py`): its made-up robot, 800 g with its weight 20 mm behind the
 * axle and 45 mm up, track 112 mm, a ball caster 80 mm behind (ASSUMED in the report), carrying
 * 150 g 80 mm ahead, low (30 mm up) or raised (120 mm up). The report counts a tyre as a line, so
 * the wheels here are 0 mm wide. Its tables print m/s² to two places and speeds to the mm/s.
 */
describe('the support triangle: the research report’s closed form (2026-12-18)', () => {
  const madeUp = (load: Load | null) => {
    const balance = modelBalance(
      withLoad(
        {
          parts: [ball(-80)],
          weight: { point: [-20, 0, 45], grams: 800 },
          wheels: { diameterMm: 56, widthMm: 0, trackMm: 112 },
        },
        load,
      ),
    );
    return stands(balance);
  };
  const object = (upMm: number): Load => ({ grams: 150, aheadMm: 80, upMm, leftMm: 0 });
  const ms2 = (mmS2: number) => mmS2 / 1000;
  const cases = [
    // case, margin mm, brake tip, × the drive base, accel tip, lat tip, v R=100, v R=300, spin °/s
    ['no object', null, 20.0, 4.36, 5.95, 13.08, 9.15, 896, 1620, 1465],
    ['object low (z=30)', object(30), 4.2, 0.97, 1.32, 17.43, 12.2, 1089, 1904, 3687],
    ['object raised (z=120)', object(120), 4.2, 0.73, 0.99, 13.08, 9.15, 943, 1649, 3193],
  ] as const;

  it.each(cases)(
    '%s: Table 1 and Table 2',
    (_, load, margin, brake, times, accel, lateral, v100, v300, spin) => {
      const { limits, weight } = madeUp(load);
      expect(limits.marginMm).toBeCloseTo(margin, 1);
      expect(supportMargin(limits.support)).toBeCloseTo(margin, 1);
      expect(ms2(limits.forward.atMmS2)).toBeCloseTo(brake, 2);
      expect(limits.forward.atMmS2 / DRIVE_BASE).toBeCloseTo(times, 2);
      expect(ms2(limits.backward.atMmS2)).toBeCloseTo(accel, 2);
      expect(ms2(Math.min(limits.left.atMmS2, limits.right.atMmS2))).toBeCloseTo(lateral, 2);
      expect(turnSpeedLimit(limits.support, 100)).toBeCloseTo(v100, 0);
      expect(turnSpeedLimit(limits.support, 300)).toBeCloseTo(v300, 0);
      expect(spinRateLimit(limits.support)).toBeCloseTo(spin, 0);
      // The forward limit is g × (how far behind the axle) ÷ height: the brief's formula.
      expect(limits.forward.atMmS2).toBeCloseTo((GRAVITY_MM_S2 * -weight.xMm) / weight.zMm, 6);
      expect(weight.grams).toBe(load ? 950 : 800);
    },
  );

  it('the brief table: half of what tips it is safe, and a turn’s speed at 1/√2', () => {
    const safe = [
      // safe brake, safe accel (m/s²), safe v on R = 100 and 300 mm (mm/s)
      [null, 2.18, 6.54, 634, 1145],
      [object(30), 0.48, 8.72, 770, 1346],
      [object(120), 0.36, 6.54, 667, 1166],
    ] as const;
    for (const [load, brake, accel, v100, v300] of safe) {
      const { limits } = madeUp(load);
      expect(ms2(limits.forward.atMmS2 / 2)).toBeCloseTo(brake, 2);
      expect(ms2(limits.backward.atMmS2 / 2)).toBeCloseTo(accel, 2);
      expect(turnSpeedLimit(limits.support, 100) / Math.SQRT2).toBeCloseTo(v100, 0);
      expect(turnSpeedLimit(limits.support, 300) / Math.SQRT2).toBeCloseTo(v300, 0);
    }
  });

  it('the textbook sideways figure, g × (track ÷ 2) ÷ height, says up to a third too much', () => {
    for (const [load, naive] of [
      [null, 12.2],
      [object(30), 12.88],
      [object(120), 9.66],
    ] as const) {
      const { limits, weight } = madeUp(load);
      const textbook = (GRAVITY_MM_S2 * 56) / weight.zMm;
      expect(ms2(textbook)).toBeCloseTo(naive, 2);
      expect(Math.min(limits.left.atMmS2, limits.right.atMmS2)).toBeLessThan(textbook);
    }
    // No object: the edge from a wheel to the caster passes 42 mm from under the weight, not 56.
    const { limits } = madeUp(null);
    expect((GRAVITY_MM_S2 * 56) / 45 / limits.left.atMmS2).toBeCloseTo(4 / 3, 6);
  });

  it('the raised object tips it at every one of its drive base’s stops, and says what helps', () => {
    const load = object(120);
    const note = words(madeUp(load), load);
    expect(note.warn).toBe(true);
    expect(note.text).toBe(
      'With the load, 950 g in all, its weight is 4.2 mm behind the wheels’ axle and 57 mm up: it stands on its wheels and the ball caster.',
    );
    expect(note.lines.map((line) => [line.kind, line.warn])).toEqual([
      ['stop', true],
      ['start', false],
      ['turn', false],
      ['help', true],
    ]);
    expect(note.lines[0]!.text).toBe(
      'Stopping (or starting backward) tips it over forward every time: 726 mm/s² tips it, and its drive base slows down at 733 mm/s².',
    );
    expect(note.lines[3]!.text).toBe(
      'What helps: Carry the load lower, or nearer the wheels’ axle. Move heavy parts back, or the wheels forward. Stop more gently: below 363 mm/s², half of what tips it (in Python, robot.settings(straight_acceleration=363)).',
    );
    expect(words(madeUp(load), load, 'th').lines[3]!.text).toBe(
      'สิ่งที่ช่วยได้: ถือของให้ต่ำลง หรือให้ใกล้เพลาล้อขึ้น ย้ายชิ้นที่หนักไปข้างหลัง หรือย้ายล้อไปข้างหน้า หยุดให้นุ่มนวลขึ้น: ให้ต่ำกว่า 363 มม./วินาที² ซึ่งเป็นครึ่งหนึ่งของค่าที่ทำให้ล้ม (ใน Python ใช้ robot.settings(straight_acceleration=363))',
    );
    // Held low it stands every stop, but with less than twice the margin.
    expect(words(madeUp(object(30)), object(30)).lines[0]).toMatchObject({ warn: true });
    expect(words(madeUp(object(30)), object(30)).lines[0]!.text).toContain('but 969 mm/s² would');
  });

  it('turns are not the risk at its drive base’s speeds: v² ÷ r at the axle, ω² × distance at the weight', () => {
    const { limits, weight } = madeUp(object(120));
    const push = turnPush(limits.support, SPEED)!;
    // 195.5 mm/s at 166.7 °/s: a turn of v ÷ ω = 67.2 mm radius; the weight goes round its
    // centre at ω² × |C − weight|.
    const omega = (SPEED.turnRateDegS * Math.PI) / 180;
    expect(push.kind).toBe('curve');
    expect(push.radiusMm).toBeCloseTo(SPEED.straightMmS / omega, 6);
    expect(push.radiusMm).toBeCloseTo(67.2, 1);
    expect(push.pushMmS2).toBeCloseTo(
      omega * omega * Math.hypot(weight.xMm, push.radiusMm - Math.abs(weight.yMm)),
      6,
    );
    // At the axle's middle that is v × ω = v² ÷ r.
    expect(omega * omega * push.radiusMm).toBeCloseTo(SPEED.straightMmS ** 2 / push.radiusMm, 6);
    expect(push.tipsAtMmS2 / push.pushMmS2).toBeGreaterThan(10);
    // The report: tipping sideways on a 100 mm turn needs 943 mm/s, and the drive base's top
    // speed is 489 mm/s.
    expect(SPEED.topStraightMmS).toBeCloseTo(489, 0);
    expect(turnSpeedLimit(limits.support, 100)).toBeGreaterThan(SPEED.topStraightMmS);
    // Spinning on the spot at its top turn rate (500 °/s) does not tip it either.
    expect(spinRateLimit(limits.support)).toBeGreaterThan(SPEED.topTurnRateDegS);
  });

  it('Table 6: the example claw robot as the report read it, with a hypothetical lift of its 40 g parcel', () => {
    // 467.1 g, its weight 21.3 mm behind the axle, 1.4 mm right, 52.4 mm up (MatPilot's method
    // before the claw was rebuilt on 2026-12-17); the parcel lifted 78 mm ahead.
    const claw = (load: Load | null) =>
      stands(
        modelBalance(
          withLoad(
            {
              parts: [ball(-80)],
              weight: { point: [-21.3, -1.4, 52.4], grams: 467.1 },
              wheels: { diameterMm: 56, widthMm: 0, trackMm: 112 },
            },
            load,
          ),
        ),
      ).limits;
    for (const [load, x, z, brake, times, lateral, v100] of [
      [null, -21.3, 52.4, 3.99, 5.44, 7.43, 799],
      [{ grams: 40, aheadMm: 78, upMm: 30, leftMm: 0 }, -13.5, 50.6, 2.61, 3.56, 8.77, 890],
      [{ grams: 40, aheadMm: 78, upMm: 80, leftMm: 0 }, -13.5, 54.6, 2.42, 3.3, 8.14, 857],
    ] as const) {
      const limits = claw(load);
      expect(limits.support.weight.xMm).toBeCloseTo(x, 1);
      expect(limits.support.weight.zMm).toBeCloseTo(z, 1);
      expect(ms2(limits.forward.atMmS2)).toBeCloseTo(brake, 2);
      expect(limits.forward.atMmS2 / DRIVE_BASE).toBeCloseTo(times, 2);
      expect(ms2(Math.min(limits.left.atMmS2, limits.right.atMmS2))).toBeCloseTo(lateral, 2);
      expect(turnSpeedLimit(limits.support, 100)).toBeCloseTo(v100, 0);
    }
  });
});

describe('MatPilot’s claw robot today, with and without a load', () => {
  const found = fixture('claw-bot.ldr');
  const loaded = (load: Load) => modelBalance(withLoad(found.balanceInput!, load));

  it('stands on a triangle: its tyres’ outer edges and the ball, and the limits each way', () => {
    const { limits } = stands(found.balance!);
    // The tyres touch the floor across their 14 mm, so the wheels' corners are 56 + 7 mm out.
    expect(limits.support.polygon.map((p) => [p.xMm, p.yMm])).toEqual([
      [-80, 0],
      [0, -63],
      [0, 63],
    ]);
    expect(limits.marginMm).toBeCloseTo(20.4, 1);
    expect(limits.forward.atMmS2).toBeCloseTo(3837, 0);
    expect(limits.forward).toMatchObject({
      over: null,
      onto: { what: 'claw-right.ldr and claw-left.ldr' },
    });
    expect(limits.backward.atMmS2).toBeCloseTo(10879, 0);
    expect(limits.backward.over!.what).toBe('the ball caster');
    // Its weight is 1.3 mm right of the middle, so it tips to the right a little sooner.
    expect(limits.left.atMmS2).toBeCloseTo(9072, 0);
    expect(limits.right.atMmS2).toBeCloseTo(8567, 0);
    // The worst turn at its own speeds: to the left, pushing it over to the right.
    expect(turnPush(limits.support, SPEED)).toMatchObject({
      kind: 'curve',
      turning: 'left',
      way: 'right',
    });
    expect(turnPush(limits.support, SPEED)!.pushMmS2).toBeCloseTo(605, 0);
    expect(turnPush(limits.support, SPEED)!.tipsAtMmS2).toBeCloseTo(7241, 0);
  });

  it('a parcel lifted ahead brings the stop limit down, but the robot still stands', () => {
    // The course's 40 g parcel, if the claw lifted it 78 mm ahead with its middle 30 mm up.
    const parcel: Load = { grams: 40, aheadMm: 78, upMm: 30, leftMm: 0 };
    const balance = stands(loaded(parcel));
    expect(balance.weight.grams).toBeCloseTo(511.6, 1);
    expect(balance.weight.xMm).toBeCloseTo(-12.7, 1);
    expect(balance.limits.forward.atMmS2).toBeCloseTo(2472.5, 0);
    const note = words(balance, parcel);
    expect(note.warn).toBe(false);
    expect(note.lines[0]!.text).toBe(
      'Stopping (or starting backward): 2473 mm/s² tips it forward onto claw-right.ldr and claw-left.ldr, 3.3 times its drive base’s 733 mm/s².',
    );
  });

  it('a heavier load held ahead and high tips it at every stop; lower, it nearly does', () => {
    // Check 43 in docs/compatibility.md.
    const load: Load = { grams: 120, aheadMm: 60, upMm: 80, leftMm: 0 };
    const balance = stands(loaded(load));
    expect(balance.weight.xMm).toBeCloseTo(-4.1, 1);
    expect(balance.weight.zMm).toBeCloseTo(57.8, 1);
    expect(balance.limits.forward.atMmS2).toBeCloseTo(695.7, 0);
    expect(balance.limits.forward.atMmS2).toBeLessThan(DRIVE_BASE);
    const note = words(balance, load);
    expect(note.warn).toBe(true);
    expect(note.lines[0]).toEqual({
      kind: 'stop',
      warn: true,
      text: 'Stopping (or starting backward) tips it forward onto claw-right.ldr and claw-left.ldr every time: 696 mm/s² tips it, and its drive base slows down at 733 mm/s².',
    });
    expect(note.lines.at(-1)!.text).toBe(
      'What helps: Carry the load lower, or nearer the wheels’ axle. Move heavy parts back, or the wheels forward. Stop more gently: below 347 mm/s², half of what tips it (in Python, robot.settings(straight_acceleration=347)).',
    );
    const lower = stands(loaded({ ...load, upMm: 30 }));
    expect(lower.limits.forward.atMmS2).toBeCloseTo(843.7, 0);
    expect(words(lower, { ...load, upMm: 30 }).lines[0]).toMatchObject({
      kind: 'stop',
      warn: true,
    });
    expect(words(lower, { ...load, upMm: 30 }).lines[0]!.text).toContain(
      'does not tip it forward onto claw-right.ldr and claw-left.ldr, but 844 mm/s² would',
    );
  });

  it('too much ahead and it leans forward onto its fingers even standing still', () => {
    const load: Load = { grams: 150, aheadMm: 80, upMm: 120, leftMm: 0 };
    const balance = loaded(load);
    expect(balance).toMatchObject({ state: 'leans', way: 'forward' });
    expect(words(balance, load).text).toBe(
      'With the load, 622 g in all, its weight is 3.8 mm ahead of the wheels’ axle, 1 mm to the right and 69 mm up, and nothing ahead of the wheels touches the floor: it would lean forward about 5° onto claw-right.ldr and claw-left.ldr. Carry the load nearer the wheels’ axle, move heavy parts back, or move the wheels forward, or put a ball caster under the front.',
    );
  });

  it('a load behind the axle: surer stops, less sure starts, and past the ball it falls', () => {
    const behind: Load = { grams: 100, aheadMm: -60, upMm: 40, leftMm: 0 };
    const balance = stands(loaded(behind));
    const own = stands(found.balance!);
    expect(balance.limits.forward.atMmS2).toBeGreaterThan(own.limits.forward.atMmS2);
    expect(balance.limits.backward.atMmS2).toBeLessThan(own.limits.backward.atMmS2);
    expect(words(balance, behind).warn).toBe(false);
    // Far behind the ball, heavy: its weight passes the ball and it tips over backward.
    const heavy: Load = { grams: 800, aheadMm: -150, upMm: 40, leftMm: 0 };
    expect(loaded(heavy)).toMatchObject({
      state: 'falls',
      way: 'backward',
      past: { what: 'the ball caster' },
    });
    expect(words(loaded(heavy), heavy).text).toContain(
      'Carry the load nearer the wheels’ axle, move heavy parts forward, or move the wheels back.',
    );
    // A load to one side moves the weight sideways, and the turn the other way tips it sooner.
    const side = stands(loaded({ grams: 100, aheadMm: 0, upMm: 60, leftMm: 50 }));
    expect(side.weight.yMm).toBeGreaterThan(5);
    expect(side.limits.left.atMmS2).toBeLessThan(own.limits.left.atMmS2);
  });
});

describe('a load as typed in or read from a file', () => {
  it('counts only a whole load within its limits; left or right is 0 when not given', () => {
    expect(readLoad({ grams: 40, aheadMm: 78, upMm: 30 })).toEqual({
      grams: 40,
      aheadMm: 78,
      upMm: 30,
      leftMm: 0,
    });
    expect(readLoad({ grams: 40, aheadMm: 78, upMm: 30, leftMm: -5 })).toMatchObject({
      leftMm: -5,
    });
    expect(readLoad({ grams: 40, aheadMm: 78 })).toBeNull();
    expect(readLoad({ grams: 0, aheadMm: 78, upMm: 30 })).toBeNull();
    expect(readLoad({ grams: LOAD_LIMITS.grams.max + 1, aheadMm: 0, upMm: 30 })).toBeNull();
    expect(readLoad({ grams: 40, aheadMm: '78', upMm: 30 })).toBeNull();
    expect(readLoad({ grams: 40, aheadMm: 78, upMm: -1 })).toBeNull();
    expect(readLoad(null)).toBeNull();
  });

  it('adds the load’s weight at its middle', () => {
    const base = input([-20, 0, 50], [ball(-80)]);
    expect(withLoad(base, null)).toBe(base);
    const added = withLoad(base, { grams: 100, aheadMm: 80, upMm: 100, leftMm: 10 });
    expect(added.weight.grams).toBe(500);
    expect(added.weight.point).toEqual([0, 2, 60]);
  });

  it('works a support out from points in any order', () => {
    const support = supportOf(
      [
        { xMm: 0, yMm: -56 },
        { xMm: -80, yMm: 0 },
        { xMm: 0, yMm: 56 },
      ],
      { xMm: -20, yMm: 0, zMm: 45 },
    );
    expect(supportMargin(support)).toBeCloseTo(20, 6);
    expect(tipAcceleration(support, -1, 0)).toBeCloseTo((GRAVITY_MM_S2 * 20) / 45, 6);
    // Outside its support: nothing holds it.
    expect(tipAcceleration({ ...support, weight: { xMm: 5, yMm: 0, zMm: 45 } }, -1, 0)).toBe(0);
  });
});
