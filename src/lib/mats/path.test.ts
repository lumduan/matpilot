import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import { english, sayPhrase, type Phrase } from '../i18n/phrase';
import { wordsFor } from '../i18n/words';
import { newRobot } from '../robots/profile';
import { runProgram, type LoadMicroPython } from '../sim/runner';
import { colorNameOf, reflectionOfColor } from './lines';
import {
  cleanItem,
  downSensors,
  followEdgeItem,
  followItem,
  lineUpItem,
  planPath,
  pathProgram,
  itemPhrase,
  stepPhrase,
  toLineItem,
  type PathItem,
  type PathRoom,
  type PathSensing,
  type PathStep,
} from './path';
import { normalHeading } from './pose';
import { MOTOR_TOP_SPEED_DEG_S } from '../robots/motion';
import { footprint } from '../robots/shape';
import { spotColor } from '../sim/sensors';
import { testPicture } from './test-picture';

const load = loadMicroPython as unknown as LoadMicroPython;
/** What the page says in English: a block, and a problem, a note or a reset. */
const stepText = (step: PathStep) => english(stepPhrase(step));
const said = (each: Phrase | null | undefined) => (each ? english(each) : '');
const start = { xMm: 200, yMm: 200, headingDeg: 0 };
const point = (xMm: number, yMm: number, backward = false): PathItem => ({
  kind: 'point',
  xMm,
  yMm,
  ...(backward ? { backward } : {}),
});

async function runOnMat(items: readonly PathItem[]) {
  const plan = planPath(start, items);
  const result = await runProgram(load, {
    files: [{ name: 'main.py', code: pathProgram(newRobot('Rover'), plan.steps) }],
    robot: {
      wheelDiameterMm: 56,
      trackMm: 112,
      left: 'A',
      right: 'B',
      mirrored: 'left',
      motorTopSpeedDegS: 1000,
    },
    start,
    timeLimitMs: 120_000,
    driveSpeed: null,
    sensors: [],
    mat: { widthMm: 2000, heightMm: 1000, pixels: null, objects: [] },
  });
  return { plan, result };
}

describe('a path made on the mat', () => {
  it('turns to face each point, then drives to it, in Pybricks’ turns', () => {
    const plan = planPath(start, [point(800, 200), point(800, 500), point(500, 500)]);
    expect(plan.steps).toEqual([
      { kind: 'straight', mm: 600 },
      { kind: 'turn', degrees: -90 },
      { kind: 'straight', mm: 300 },
      { kind: 'turn', degrees: -90 },
      { kind: 'straight', mm: 300 },
    ]);
    expect(plan.steps.map(stepText)).toEqual([
      'move forward 600 mm',
      'turn left 90°',
      'move forward 300 mm',
      'turn left 90°',
      'move forward 300 mm',
    ]);
    expect(plan.items.map((each) => each.steps.length)).toEqual([1, 2, 2]);
    expect(plan.lengthMm).toBe(1200);
    expect(plan.segments.every((segment) => !segment.backward)).toBe(true);
  });

  it('drives to a point backward: its back to the point first, then a negative drive', () => {
    // Facing right at (200, 200); a point behind it needs no turn at all.
    const behind = planPath(start, [point(0, 200, true)]);
    expect(behind.steps).toEqual([{ kind: 'straight', mm: -200 }]);
    expect(behind.end).toEqual({ xMm: 0, yMm: 200, headingDeg: 0 });
    expect(behind.segments).toEqual([
      { from: start, to: { xMm: 0, yMm: 200, headingDeg: 0 }, backward: true },
    ]);
    // A point above it: forward turns left 90°; backward turns right 90° and reverses.
    expect(planPath(start, [point(200, 500)]).steps).toEqual([
      { kind: 'turn', degrees: -90 },
      { kind: 'straight', mm: 300 },
    ]);
    const up = planPath(start, [point(200, 500, true)]);
    expect(up.steps).toEqual([
      { kind: 'turn', degrees: 90 },
      { kind: 'straight', mm: -300 },
    ]);
    expect(up.steps.map(stepText)).toEqual(['turn right 90°', 'move backward 300 mm']);
    // In the Thai blocks' own words (blocks/texts/th.json) once the blocks are translated.
    const thai = wordsFor('th', true);
    expect(up.steps.map((step) => sayPhrase(thai, stepPhrase(step)))).toEqual([
      'เลี้ยว ขวา 90°',
      'เคลื่อนที่ ถอยหลัง 300 mm',
    ]);
    expect(up.end.xMm).toBeCloseTo(200, 6);
    expect(up.end.yMm).toBeCloseTo(500, 6);
    expect(up.lengthMm).toBe(300);
  });

  it('takes moves of its own, and works each point out from where they leave the robot', () => {
    const plan = planPath(start, [
      { kind: 'straight', mm: 300 },
      { kind: 'turn', degrees: -90 },
      { kind: 'wait', seconds: 1.5 },
      { kind: 'speed', percent: 70 },
      { kind: 'straight', mm: -100 },
      point(500, 400),
    ]);
    expect(plan.steps.map(stepText)).toEqual([
      'move forward 300 mm',
      'turn left 90°',
      'wait 1.5 seconds',
      'set movement speed to 70 %',
      'move backward 100 mm',
      'move forward 300 mm',
    ]);
    // After a left turn it faces up (90°); 100 mm back puts it at (500, 100), right under the
    // point, so the point needs no turn.
    expect(plan.items[4]!.pose).toEqual({ xMm: 500, yMm: 100, headingDeg: 90 });
    expect(plan.items[5]!.steps).toEqual([{ kind: 'straight', mm: 300 }]);
    expect(plan.segments.map((segment) => segment.backward)).toEqual([false, true, false]);
    expect(plan.lengthMm).toBe(700);
  });

  it('turns the short way, skips points on top of each other, and keeps rounding from adding up', () => {
    const plan = planPath({ xMm: 0, yMm: 0, headingDeg: 170 }, [
      point(-1000, -100),
      point(-1002, -101),
    ]);
    // From 170° to about 185.7°: 16° left (Pybricks −16).
    expect(plan.steps).toEqual([
      { kind: 'turn', degrees: -16 },
      { kind: 'straight', mm: 1005 },
    ]);
    expect(plan.items[1]!.steps).toEqual([]);
    // Twenty segments at an awkward angle end close to the last point, forward or backward.
    for (const backward of [false, true]) {
      const points = Array.from({ length: 20 }, (_, i) =>
        point(200 + (i + 1) * 73.3, 200 + (i + 1) * 31.7 * (i % 2 === 0 ? 1 : 1.2), backward),
      );
      const last = planPath(start, points).end;
      const target = points.at(-1) as { xMm: number; yMm: number };
      expect(Math.hypot(last.xMm - target.xMm, last.yMm - target.yMm)).toBeLessThan(2);
    }
  });

  it('keeps what a child types inside what the blocks take', () => {
    expect(cleanItem({ kind: 'turn', degrees: 400.4 })).toEqual({ kind: 'turn', degrees: 360 });
    expect(cleanItem({ kind: 'turn', degrees: -0.2 })).toEqual({ kind: 'turn', degrees: -1 });
    expect(cleanItem({ kind: 'straight', mm: Number.NaN })).toEqual({ kind: 'straight', mm: 1 });
    expect(cleanItem({ kind: 'straight', mm: -12.6 })).toEqual({ kind: 'straight', mm: -13 });
    expect(cleanItem({ kind: 'wait', seconds: 0 })).toEqual({ kind: 'wait', seconds: 0.1 });
    expect(cleanItem({ kind: 'wait', seconds: 2.345 })).toEqual({ kind: 'wait', seconds: 2.3 });
    expect(cleanItem({ kind: 'speed', percent: 1 })).toEqual({ kind: 'speed', percent: 5 });
    expect(cleanItem({ kind: 'speed', percent: 120 })).toEqual({ kind: 'speed', percent: 100 });
    expect(cleanItem({ kind: 'point', xMm: 1.26, yMm: 2, backward: false })).toEqual({
      kind: 'point',
      xMm: 1.3,
      yMm: 2,
    });
  });

  it('runs on the mat and ends where the path ends', async () => {
    const { plan, result } = await runOnMat([point(700, 350), point(1100, 300)]);
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(end.xMm).toBeCloseTo(plan.end.xMm, 0);
    expect(end.yMm).toBeCloseTo(plan.end.yMm, 0);
    expect(end.headingDeg).toBeCloseTo(plan.end.headingDeg, 0);
  });

  it('runs backward, a wait and a new speed on the mat as the blocks would', async () => {
    const drive = [point(700, 350), point(300, 600, true)];
    const plain = await runOnMat(drive);
    const slower = await runOnMat([{ kind: 'speed', percent: 20 }, ...drive]);
    const waiting = await runOnMat([...drive.slice(0, 1), { kind: 'wait', seconds: 2 }, drive[1]!]);
    for (const { plan, result } of [plain, slower, waiting]) {
      expect(result.end).toEqual({ reason: 'finished' });
      const end = result.frames.at(-1)!.pose;
      expect(end.xMm).toBeCloseTo(plan.end.xMm, 0);
      expect(end.yMm).toBeCloseTo(plan.end.yMm, 0);
    }
    // 20 % is half the drive base's own 40 %, so the drives take longer.
    expect(slower.result.timeMs).toBeGreaterThan(plain.result.timeMs * 1.5);
    // The wait adds its 2 s.
    expect(waiting.result.timeMs - plain.result.timeMs).toBeGreaterThanOrEqual(1990);
    expect(waiting.result.timeMs - plain.result.timeMs).toBeLessThan(2100);
    expect(pathProgram(newRobot('Rover'), slower.plan.steps)).toContain('set_movement_speed(20)');
  });
});

describe('“To a line” on a path (ADR 0021)', () => {
  const robot = {
    ...newRobot('Liner'),
    sensors: [
      { type: 'color' as const, port: 'C' as const, xMm: 60, yMm: 0, facing: 'down' as const },
    ],
  };
  // A black line across the mat at x = 800 to 820, and a green band (a start area's border) at 400.
  const pixels = testPicture(2000, 1000, [
    { x: 800, y: 0, w: 20, h: 1000, rgb: [20, 20, 20] },
    { x: 1500, y: 0, w: 10, h: 1000, rgb: [40, 150, 80] },
  ]);
  const sensing = (
    line = { onLine: 7.8, onMat: 100, color: 'NONE' as string | null },
  ): PathSensing => ({
    widthMm: 2000,
    heightMm: 1000,
    reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
    colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
    line,
    sensors: downSensors(robot),
  });
  const from = { xMm: 200, yMm: 500, headingDeg: 0 };
  const toLine = (extra: Partial<Extract<PathItem, { kind: 'toLine' }>> = {}): PathItem =>
    ({
      ...toLineItem(robot),
      ...extra,
    }) as PathItem;

  it('stops where the sensor meets the line, and plans the next move from there', () => {
    const plan = planPath(from, [toLine(), point(1300, 500)], sensing());
    const stop = plan.items[0]!;
    // The sensor, 60 mm ahead of the axle, reaches the line's edge at about x = 797.
    expect(stop.pose.xMm).toBeGreaterThan(733);
    expect(stop.pose.xMm).toBeLessThan(742);
    expect(stop.problems).toEqual([]);
    expect(said(stop.resets)).toContain('C on the line’s edge');
    expect(plan.steps[0]).toEqual({ kind: 'line', onLine: 7.8, onMat: 100 });
    expect(stepText(plan.steps[1]!)).toBe('move forward until C sees the line');
    // The point is planned from where the robot stops, not from where it started.
    expect(plan.items[1]!.steps).toEqual([
      { kind: 'straight', mm: Math.round(1300 - stop.pose.xMm) },
    ]);
  });

  it('says what goes wrong: no sensor, no line, the mat’s edge, or something else that looks dark', () => {
    const noSensor = planPath(from, [toLine({ port: 'D' })], sensing()).items[0]!;
    expect(said(noSensor.problems[0])).toContain('no colour sensor looking down on port D');
    const away = planPath({ ...from, headingDeg: 90 }, [toLine()], sensing()).items[0]!;
    expect(said(away.problems[0])).toContain('reaches the mat’s edge');
    // Backing away from the line: nothing within 1500 mm on a 2 m mat, from x = 1900 forward.
    const none = planPath(
      { xMm: 1000, yMm: 500, headingDeg: 0 },
      [toLine({ target: 'RED' })],
      sensing(),
    ).items[0]!;
    expect(said(none.problems[0])).toMatch(/reaches the mat’s edge|finds no red/);
    // From x = 1000, the green band at 1500 is darker than halfway: not the chosen black line.
    const border = planPath({ xMm: 1000, yMm: 500, headingDeg: 0 }, [toLine()], sensing())
      .items[0]!;
    expect(said(border.problems[0])).toContain('not the chosen line');
    expect(border.resets).toBeNull();
    // Without the mat's picture the page cannot plan it.
    expect(said(planPath(from, [toLine()]).items[0]!.problems[0])).toContain('picture');
  });

  it('runs on the mat and stops where the plan says', async () => {
    const plan = planPath(
      from,
      [toLine(), { kind: 'turn', degrees: 90 }, toLine({ backward: true })],
      sensing(),
    );
    const code = pathProgram(robot, plan.steps);
    expect(code).toContain('drive_until_line(colour_sensor_c, 1)');
    expect(code).toContain('drive_until_line(colour_sensor_c, -1)');
    expect(code).toContain('set_line(7.8, 100)');
    const result = await runProgram(load, {
      files: [{ name: 'main.py', code }],
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
      },
      start: from,
      timeLimitMs: 60_000,
      driveSpeed: null,
      sensors: robot.sensors.map((sensor) => ({ ...sensor })),
      mat: { widthMm: 2000, heightMm: 1000, pixels, objects: [] },
    });
    expect(result.end).toEqual({ reason: 'finished' });
    const first = plan.items[0]!.pose;
    const passed = result.frames.find((frame) => frame.pose.xMm >= first.xMm - 0.5);
    expect(passed).toBeDefined();
    // The run stops a step's drive past the plan's place at most.
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(end.yMm - plan.end.yMm)).toBeLessThan(1);
    expect(Math.abs(end.xMm - first.xMm)).toBeLessThan(4);
  });
});

describe('“Follow line” on a path (ADR 0021, 14d)', () => {
  const robot = {
    ...newRobot('Follower'),
    sensors: [
      { type: 'color' as const, port: 'C' as const, xMm: 60, yMm: 30, facing: 'down' as const },
      { type: 'color' as const, port: 'D' as const, xMm: 60, yMm: -30, facing: 'down' as const },
    ],
  };
  // A black line along x at y = 500 to 520, and a crossing strip at x = 1200 to 1220.
  const pixels = testPicture(2000, 1000, [
    { x: 100, y: 500, w: 1700, h: 20, rgb: [20, 20, 20] },
    { x: 1200, y: 300, w: 20, h: 400, rgb: [20, 20, 20] },
  ]);
  const sensing: PathSensing = {
    widthMm: 2000,
    heightMm: 1000,
    reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
    colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
    line: { onLine: 7.8, onMat: 100, color: 'NONE' },
    sensors: downSensors(robot),
  };
  // C (on the robot's left) sits on the line's right edge (y = 500) driving +x.
  const from = { xMm: 200, yMm: 472, headingDeg: 0 };
  const follow = (extra: Partial<Extract<PathItem, { kind: 'follow' }>> = {}): PathItem =>
    ({ ...followEdgeItem(robot), edge: 'RIGHT', ...extra }) as PathItem;

  it('follows the line’s edge and stops where the other sensor meets a crossing', () => {
    // With two sensors the default is the line between them; on an edge is asked for by name.
    expect(followItem(robot)).toMatchObject({
      kind: 'followBetween',
      leftPort: 'C',
      rightPort: 'D',
    });
    expect(followEdgeItem(robot)).toMatchObject({ port: 'C', stopPort: 'D', until: 'cross' });
    const plan = planPath(from, [follow()], sensing);
    const end = plan.items[0]!;
    expect(end.problems).toEqual([]);
    expect(said(end.resets)).toBe('on the line’s right edge, facing along it');
    // D, 60 mm ahead of the axle, reaches the crossing at x = 1200.
    expect(end.pose.xMm).toBeGreaterThan(1130);
    expect(end.pose.xMm).toBeLessThan(1145);
    expect(Math.abs(end.pose.headingDeg)).toBeLessThan(3);
    expect(plan.steps[0]).toEqual({ kind: 'line', onLine: 7.8, onMat: 100 });
    expect(stepText(plan.steps[1]!)).toBe(
      'follow the line with C on its right edge until D sees the line',
    );
    expect(plan.segments.length).toBeGreaterThan(10);
    // For a distance instead.
    const far = planPath(from, [follow({ until: 'mm', mm: 400 })], sensing).items[0]!;
    expect(far.pose.xMm).toBeCloseTo(600, -1);
  });

  it('says when it loses the line, or lacks a second sensor', () => {
    // Above the line, following its right edge: it steers away and loses it.
    const lost = planPath({ ...from, yMm: 540 }, [follow({ until: 'mm', mm: 600 })], sensing)
      .items[0]!;
    expect(said(lost.problems[0])).toContain('loses the line');
    expect(lost.resets).toBeNull();
    const same = planPath(from, [follow({ stopPort: 'C' })], sensing).items[0]!;
    expect(said(same.problems[0])).toContain('two colour sensors');
  });

  it('runs on the mat and ends where the plan says', async () => {
    const plan = planPath(from, [follow()], sensing);
    const code = pathProgram(robot, plan.steps);
    expect(code).toContain('follow_line_until(colour_sensor_c, -1, colour_sensor_d)');
    expect(code).toContain('FOLLOW_GAIN = FOLLOW_SPEED_MM_S / 100');
    const result = await runProgram(load, {
      files: [{ name: 'main.py', code }],
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
      },
      start: from,
      timeLimitMs: 60_000,
      driveSpeed: null,
      sensors: robot.sensors.map((sensor) => ({ ...sensor })),
      mat: { widthMm: 2000, heightMm: 1000, pixels, objects: [] },
    });
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(end.xMm - plan.end.xMm)).toBeLessThan(10);
    expect(Math.abs(end.yMm - plan.end.yMm)).toBeLessThan(5);
    expect(Math.abs(end.headingDeg - plan.end.headingDeg)).toBeLessThan(3);
  });
});

describe('“Wall” on a path, and the walls (ADR 0021, 14a)', () => {
  const robot = newRobot('Squarer');
  const outline = footprint(robot);
  const room: PathRoom = {
    widthMm: 2000,
    heightMm: 1000,
    walls: true,
    outline,
    // 40 % of a medium motor's top speed with 56 mm wheels, as the Mats page works it out.
    pushMmS: (0.4 * MOTOR_TOP_SPEED_DEG_S[robot.drive.motor] * Math.PI * 56) / 360,
  };
  const wall = (extra: Partial<Extract<PathItem, { kind: 'wall' }>> = {}): PathItem => ({
    kind: 'wall',
    seconds: 1,
    ...extra,
  });
  // Facing up, turned 10° left, 400 mm from the bottom wall.
  const from = { xMm: 600, yMm: 400, headingDeg: 100 };

  it('drives close to the wall, pushes, and plans the next move from flat against it', () => {
    const plan = planPath(from, [wall(), { kind: 'straight', mm: 120 }], null, room);
    const square = plan.items[0]!;
    expect(square.problems).toEqual([]);
    expect(said(square.resets)).toBe('facing up, its back flat against the bottom wall');
    // The back is -minX behind the axle.
    expect(square.pose.yMm).toBeCloseTo(-outline.minX, 5);
    expect(normalHeading(square.pose.headingDeg)).toBeCloseTo(90, 5);
    const [approach, push] = square.steps;
    expect(approach).toMatchObject({ kind: 'straight' });
    expect((approach as { mm: number }).mm).toBeLessThan(0);
    expect(push).toEqual({ kind: 'wall', forward: false, seconds: 1 });
    expect(stepText(push!)).toBe('square up on the wall going backward for 1 seconds');
    expect(plan.items[1]!.pose.yMm).toBeCloseTo(-outline.minX + 120, 5);
  });

  it('says when the wall is met too slanted, missing, or the push is too short', () => {
    const slanted = planPath({ ...from, headingDeg: 140 }, [wall()], null, room).items[0]!;
    expect(said(slanted.problems[0])).toContain('50° off square');
    expect(slanted.resets).toBeNull();
    const none = planPath(from, [wall()], null, { ...room, walls: false }).items[0]!;
    expect(said(none.problems[0])).toContain('no walls');
    const short = planPath(from, [wall({ seconds: 0.2 })], null, room).items[0]!;
    expect(said(short.problems[0])).toContain('does not reach the wall');
  });

  it('says when a turn beside the wall sweeps the robot into it (the mockup’s finding 2)', () => {
    const turning = planPath(from, [wall(), { kind: 'turn', degrees: 90 }], null, room);
    expect(said(turning.items[1]!.problems[0])).toContain('turns into the bottom wall');
    const away = planPath(
      from,
      [wall(), { kind: 'straight', mm: 120 }, { kind: 'turn', degrees: 90 }],
      null,
      room,
    );
    expect(away.items[2]!.problems).toEqual([]);
    const through = planPath(from, [{ kind: 'straight', mm: -500 }], null, room).items[0]!;
    expect(said(through.problems[0])).toContain('drives into the bottom wall');
  });

  it('runs on the mat with its walls and ends flat where the plan says', async () => {
    const plan = planPath(from, [wall()], null, room);
    const code = pathProgram(robot, plan.steps);
    expect(code).toContain('square_on_wall(-1, 1000)');
    expect(code).toContain('WALL_PUSH = 40');
    const result = await runProgram(load, {
      files: [{ name: 'main.py', code }],
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: MOTOR_TOP_SPEED_DEG_S[robot.drive.motor],
        outline,
      },
      start: from,
      timeLimitMs: 30_000,
      driveSpeed: null,
      sensors: [],
      mat: { widthMm: 2000, heightMm: 1000, pixels: null, objects: [], walls: true },
    });
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(end.yMm).toBeCloseTo(plan.end.yMm, 0);
    expect(normalHeading(end.headingDeg)).toBeCloseTo(90, 0);
    expect(Math.abs(end.xMm - plan.end.xMm)).toBeLessThan(15);
    expect(result.wallContacts[0]?.wall).toBe('bottom');
  });
});

describe('“Line up” on a path (ADR 0021, 14c)', () => {
  const robot = {
    ...newRobot('Liner2'),
    sensors: [
      { type: 'color' as const, port: 'C' as const, xMm: 60, yMm: 40, facing: 'down' as const },
      { type: 'color' as const, port: 'D' as const, xMm: 60, yMm: -40, facing: 'down' as const },
    ],
  };
  // A black line across the mat at y = 600 to 620.
  const pixels = testPicture(2000, 1000, [{ x: 0, y: 600, w: 2000, h: 20, rgb: [20, 20, 20] }]);
  const sensing: PathSensing = {
    widthMm: 2000,
    heightMm: 1000,
    reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
    colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
    line: { onLine: 7.8, onMat: 100, color: 'NONE' },
    sensors: downSensors(robot),
    wheels: { diameterMm: 56, trackMm: 112 },
  };
  // Facing up, turned 15° right.
  const from = { xMm: 1000, yMm: 400, headingDeg: 75 };

  it('ends square to the line with both sensors on its edge', () => {
    expect(lineUpItem(robot)).toMatchObject({ kind: 'lineUp', leftPort: 'C', rightPort: 'D' });
    const plan = planPath(from, [lineUpItem(robot)], sensing);
    const end = plan.items[0]!;
    expect(end.problems).toEqual([]);
    expect(said(end.resets)).toBe('square to the line, both sensors on its edge, facing up');
    expect(end.pose.headingDeg).toBeCloseTo(90, 0);
    // The sensors, 60 mm ahead of the axle, on the edge at y = 600.
    expect(end.pose.yMm).toBeGreaterThan(535);
    expect(end.pose.yMm).toBeLessThan(545);
    expect(stepText(plan.steps[1]!)).toBe(
      'line up on the line going forward with C on the left and D on the right',
    );
  });

  it('says when it needs two sensors, or has them the wrong way round', () => {
    const one = { ...sensing, sensors: new Map([...sensing.sensors].slice(0, 1)) };
    expect(said(planPath(from, [lineUpItem(robot)], one).items[0]!.problems[0])).toContain(
      'two colour sensors',
    );
    const swapped = planPath(from, [{ kind: 'lineUp', leftPort: 'D', rightPort: 'C' }], sensing)
      .items[0]!;
    expect(said(swapped.problems[0])).toContain('swap them');
  });

  it('runs on the mat and ends where the plan says', async () => {
    const plan = planPath(from, [lineUpItem(robot)], sensing);
    const code = pathProgram(robot, plan.steps);
    expect(code).toContain('line_up(colour_sensor_c, colour_sensor_d, 1)');
    const result = await runProgram(load, {
      files: [{ name: 'main.py', code }],
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
      },
      start: from,
      timeLimitMs: 30_000,
      driveSpeed: null,
      sensors: robot.sensors.map((sensor) => ({ ...sensor })),
      mat: { widthMm: 2000, heightMm: 1000, pixels, objects: [] },
    });
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(end.yMm - plan.end.yMm)).toBeLessThan(3);
    expect(Math.abs(end.headingDeg - plan.end.headingDeg)).toBeLessThan(1);
    expect(Math.abs(end.xMm - plan.end.xMm)).toBeLessThan(10);
  });
});

describe('“Follow line” with two sensors, the line between them (ADR 0021, amendment)', () => {
  const robotAt = (half: number) => ({
    ...newRobot('Between'),
    sensors: [
      { type: 'color' as const, port: 'C' as const, xMm: 60, yMm: half, facing: 'down' as const },
      { type: 'color' as const, port: 'D' as const, xMm: 60, yMm: -half, facing: 'down' as const },
    ],
  });
  // A 20 mm line along x at y = 500 to 520, and a crossing strip at x = 1000 to 1020.
  const pixels = testPicture(2000, 1000, [
    { x: 100, y: 500, w: 1700, h: 20, rgb: [20, 20, 20] },
    { x: 1000, y: 300, w: 20, h: 400, rgb: [20, 20, 20] },
  ]);
  const sensingFor = (
    robot: ReturnType<typeof robotAt>,
    widthMm: number | null = 20,
  ): PathSensing => ({
    widthMm: 2000,
    heightMm: 1000,
    reflectionAt: (x, y) => reflectionOfColor(spotColor(pixels, { x, y })),
    colorAt: (x, y) => colorNameOf(spotColor(pixels, { x, y })),
    line: { onLine: 7.8, onMat: 100, color: 'NONE', widthMm },
    sensors: downSensors(robot),
  });
  const from = { xMm: 300, yMm: 516, headingDeg: 3 };

  it('keeps the line in the middle and stops where both sensors meet a crossing', () => {
    const robot = robotAt(16);
    const item = { ...followItem(robot), until: 'cross' } as PathItem;
    const plan = planPath(from, [item], sensingFor(robot));
    const end = plan.items[0]!;
    expect(end.problems).toEqual([]);
    expect(end.notes).toEqual([]);
    expect(said(end.resets)).toBe('on the line’s middle, facing along it');
    expect(end.pose.yMm).toBeCloseTo(510, 0);
    expect(end.pose.xMm).toBeGreaterThan(930);
    expect(end.pose.xMm).toBeLessThan(945);
    expect(stepText(plan.steps[1]!)).toBe(
      'follow the line between C and D until both see a crossing line',
    );
  });

  it('says when the sensors are too far apart or too close for the line', () => {
    const wide = robotAt(32);
    const far = planPath(from, [followItem(wide)], sensingFor(wide)).items[0]!;
    expect(said(far.notes[0])).toContain('64 mm apart, more than twice the line’s 20 mm');
    expect(said(far.notes[0])).toContain('30 to 35 mm');
    const near = robotAt(6);
    expect(said(planPath(from, [followItem(near)], sensingFor(near)).items[0]!.notes[0])).toContain(
      'only 12 mm apart',
    );
    const swapped = planPath(
      from,
      [{ kind: 'followBetween', leftPort: 'D', rightPort: 'C', until: 'mm', mm: 300 }],
      sensingFor(wide),
    ).items[0]!;
    expect(said(swapped.problems[0])).toContain('swap them');
  });

  it('runs on the mat and ends where the plan says', async () => {
    const robot = robotAt(16);
    const plan = planPath(
      from,
      [{ ...followItem(robot), until: 'cross' } as PathItem],
      sensingFor(robot),
    );
    const code = pathProgram(robot, plan.steps);
    expect(code).toContain('follow_between_until(colour_sensor_c, colour_sensor_d)');
    expect(code).toContain('BETWEEN_GAIN = FOLLOW_SPEED_MM_S / 200');
    const result = await runProgram(load, {
      files: [{ name: 'main.py', code }],
      robot: {
        wheelDiameterMm: 56,
        trackMm: 112,
        left: 'A',
        right: 'B',
        mirrored: 'left',
        motorTopSpeedDegS: 1000,
      },
      start: from,
      timeLimitMs: 30_000,
      driveSpeed: null,
      sensors: robot.sensors.map((sensor) => ({ ...sensor })),
      mat: { widthMm: 2000, heightMm: 1000, pixels, objects: [] },
    });
    expect(result.end).toEqual({ reason: 'finished' });
    const end = result.frames.at(-1)!.pose;
    expect(Math.abs(end.xMm - plan.end.xMm)).toBeLessThan(10);
    expect(Math.abs(end.yMm - plan.end.yMm)).toBeLessThan(2);
    expect(Math.abs(end.headingDeg - plan.end.headingDeg)).toBeLessThan(2);
  });
});

describe('a move in a few words, as its row says it', () => {
  const MOVES: readonly (readonly [PathItem, string, string])[] = [
    [{ kind: 'point', xMm: 10, yMm: 20 }, 'Drive to point 2', 'วิ่งไปจุดที่ 2'],
    [{ kind: 'point', xMm: 1, yMm: 2, backward: true }, 'Back up to point 2', 'ถอยไปจุดที่ 2'],
    [{ kind: 'straight', mm: 300 }, 'Forward 300 mm', 'เดินหน้า 300 มม.'],
    [{ kind: 'straight', mm: -80 }, 'Backward 80 mm', 'ถอยหลัง 80 มม.'],
    [{ kind: 'turn', degrees: 90 }, 'Turn right 90°', 'เลี้ยวขวา 90°'],
    [{ kind: 'turn', degrees: -45 }, 'Turn left 45°', 'เลี้ยวซ้าย 45°'],
    [{ kind: 'wait', seconds: 1.5 }, 'Wait 1.5 s', 'รอ 1.5 วินาที'],
    [{ kind: 'speed', percent: 40 }, 'Speed 40 %', 'ความเร็ว 40 %'],
    [
      { kind: 'toLine', port: 'D', target: 'LINE' },
      'Forward until it sees the line',
      'เดินหน้าจนเห็นเส้น',
    ],
    [
      { kind: 'toLine', port: 'D', target: 'RED', backward: true },
      'Backward until it sees red',
      'ถอยหลังจนเห็นสีแดง',
    ],
    [
      { kind: 'follow', port: 'D', edge: 'LEFT', until: 'mm', mm: 400, stopPort: 'C' },
      'Follow the line 400 mm',
      'ตามเส้นไป 400 มม.',
    ],
    [
      { kind: 'followBetween', leftPort: 'D', rightPort: 'C', until: 'cross', mm: 400 },
      'Follow the line to a crossing',
      'ตามเส้นจนเจอเส้นขวาง',
    ],
    [{ kind: 'lineUp', leftPort: 'D', rightPort: 'C' }, 'Line up on the line', 'จัดตัวตรงเส้น'],
    [
      { kind: 'lineUp', leftPort: 'D', rightPort: 'C', backward: true },
      'Line up on the line backward',
      'ถอยจัดตัวตรงเส้น',
    ],
    [{ kind: 'wall', seconds: 1 }, 'Its back against the wall', 'ถอยชิดกำแพง'],
    [{ kind: 'wall', seconds: 1, forward: true }, 'Its front against the wall', 'เดินหน้าชิดกำแพง'],
  ];

  it.each(MOVES)('%o', (item, inEnglish, inThai) => {
    expect(english(itemPhrase(item, 2))).toBe(inEnglish);
    // In the page's language, whichever the blocks are in.
    for (const translated of [false, true]) {
      expect(sayPhrase(wordsFor('th', translated), itemPhrase(item, 2))).toBe(inThai);
    }
  });
});
