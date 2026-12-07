/**
 * Two robots in one physics world (ADR 0026, step 16b): every parcel is there once, so one robot
 * can carry what another let go of, and two robots pushing one box meet it from both sides. The
 * robots are the example claw robot (src/lib/ldraw/fixtures/claw-bot.ldr), as in ./claw.test.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it, vi } from 'vitest';
import { readLdraw } from '../ldraw/model';
import { boxRect, movingGeometry, turnedRects } from '../ldraw/moving';
import { robotFromModel } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import type { Solid } from '../physics/world';
import type { Pose } from './engine';
import { loadRapier } from './expect-runs';
import { runProgram, type LoadMicroPython, type SimInput, type SimResult } from './runner';
import { runTeam, type TeamResult } from './team';

const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures/claw-bot.ldr'), 'utf8');
const read = readLdraw(text, 'claw-bot.ldr');
if (!read.ok) throw new Error(read.message);
const table = realBoxTable();
const found = robotFromModel(read.model, table);
if (!found.ok) throw new Error('not a robot');
const { parts, body } = movingGeometry(read.model, found.robot.frame, table, [
  { submodel: 'claw-right.ldr', port: 'E', axis: 'y', ratio: 1 },
  { submodel: 'claw-left.ldr', port: 'E', axis: 'y', ratio: -1 },
]);
const rects = [...body.map(boxRect), ...parts.flatMap((part) => turnedRects(part, 0))];
const outline = {
  minX: Math.min(...rects.map((r) => r.minX)),
  maxX: Math.max(...rects.map((r) => r.maxX)),
  minY: Math.min(...rects.map((r) => r.minY)),
  maxY: Math.max(...rects.map((r) => r.maxY)),
};
/** A parcel between the open fingers is this far ahead of the wheels' middle, mm (./claw.test.ts). */
const AHEAD_MM = 56 + 3.6 + 0.5 + 16;

const block = (x: number, extra: Partial<Solid> = {}): Solid => ({
  id: 'g',
  name: 'Block',
  shape: 'box',
  xMm: x,
  yMm: 450,
  turnDeg: 0,
  lengthMm: 32,
  widthMm: 32,
  heightMm: 40,
  massG: 40,
  fixed: false,
  ...extra,
});

const HEADER = `from pybricks.parameters import Direction, Port, Stop
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import run_task, wait

left = Motor(Port.B, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.A)
robot = DriveBase(left, right, 56, 112)
claw = Motor(Port.E)
`;
const task = (lines: readonly string[]) =>
  `${HEADER}\nasync def main():\n${lines.map((line) => `    ${line}`).join('\n')}\n\nrun_task(main())\n`;

const input = (
  code: string,
  start: Pose,
  solids: readonly Solid[],
  timeLimitMs = 14_000,
): SimInput => ({
  files: [{ name: 'main.py', code }],
  robot: {
    wheelDiameterMm: 56,
    trackMm: 112,
    left: 'B',
    right: 'A',
    mirrored: 'left',
    motorTopSpeedDegS: 1050,
    outline,
    heightMm: 90,
  },
  start,
  timeLimitMs,
  driveSpeed: null,
  sensors: [],
  mat: { widthMm: 1400, heightMm: 900, pixels: null, objects: [], walls: true },
  physics: { solids, moving: parts, body },
});
const load = loadMicroPython as unknown as LoadMicroPython;
// Two robots with claws in one physics world: a minute of it takes seconds on a busy machine.
vi.setConfig({ testTimeout: 60_000 });
const team = (a: SimInput, b: SimInput) =>
  runTeam(
    load,
    [
      { name: 'robot A', input: a },
      { name: 'robot B', input: b },
    ],
    { loadRapier },
  );
const contacts = (result: SimResult) =>
  (result.physics?.contacts ?? []).map((contact) => ({
    kind: contact.kind,
    what: contact.what,
    t: contact.t,
  }));
const objectAt = (result: SimResult, t: number) =>
  result.frames.filter((frame) => frame.t <= t).at(-1)!.objects![0]!;

// --- A hand-over ---------------------------------------------------------------------------

const A_START: Pose = { xMm: 300, yMm: 450, headingDeg: 0 };
/** A carries the block 300 mm on and lets it go, then backs away. */
const A_CARRIES = task([
  'await claw.run_until_stalled(-100, then=Stop.HOLD, duty_limit=40)',
  'await robot.straight(300)',
  'await claw.run_angle(100, 40)',
  'await robot.straight(-200)',
]);
/** Where A lets the block go, in the simulation (the first test checks it), MAT frame x, mm. */
const DROPPED_X = 678;
const B_START: Pose = { xMm: 1050, yMm: 450, headingDeg: 180 };
/** B waits for A to back away, drives up to the block, grips it, and carries it up the mat. */
const bTakes = (mm: number) =>
  task([
    'await wait(5000)',
    `await robot.straight(${mm})`,
    'await claw.run_until_stalled(-100, then=Stop.HOLD, duty_limit=40)',
    'await robot.turn(90)',
    'await robot.straight(200)',
    'await claw.run_angle(100, 40)',
    'await robot.straight(-150)',
  ]);
const B_DRIVES = Math.round(B_START.xMm - (DROPPED_X + AHEAD_MM));

const handOver = () =>
  team(
    input(A_CARRIES, A_START, [block(A_START.xMm + AHEAD_MM)]),
    input(bTakes(B_DRIVES), B_START, [block(A_START.xMm + AHEAD_MM)]),
  );

describe('two robots in one physics world (ADR 0026, 16b)', () => {
  it('a robot in the shared world does what it does alone', async () => {
    // The team's round runs each robot's step in two halves round one step of the world
    // (../sim/engine.ts, beginStep), so what a robot pushes, grips and lets go happens at the
    // same moments as when it runs alone.
    const alone = await runProgram(
      load,
      input(
        `${HEADER}
claw.run_until_stalled(-100, then=Stop.HOLD, duty_limit=40)
robot.straight(300)
claw.run_angle(100, 40)
robot.straight(-200)
`,
        A_START,
        [block(A_START.xMm + AHEAD_MM)],
      ),
      { loadRapier },
    );
    const together = await team(
      input(A_CARRIES, A_START, [block(A_START.xMm + AHEAD_MM)]),
      input(task(['await wait(100)']), B_START, [block(A_START.xMm + AHEAD_MM)]),
    );
    const a = together.robots[0]!.result;
    expect(contacts(a)).toEqual(contacts(alone));
    expect(a.frames.at(-1)!.pose.xMm).toBeCloseTo(alone.frames.at(-1)!.pose.xMm, 3);
    const end = (result: SimResult) => result.frames.at(-1)!.objects![0]!;
    expect(Math.abs(end(a).xMm - end(alone).xMm)).toBeLessThan(1);
    expect(Math.abs(end(a).yMm - end(alone).yMm)).toBeLessThan(1);
    // Where it lets the block go, which B drives up to below.
    expect(Math.abs(end(a).xMm - DROPPED_X)).toBeLessThan(1);
  });

  it('hands a parcel over: A carries it and lets it go, B grips the same parcel and carries it on', async () => {
    const result = await handOver();
    const [a, b] = result.robots.map((robot) => robot.result) as [SimResult, SimResult];
    expect(a.end).toEqual({ reason: 'finished' });
    expect(b.end).toEqual({ reason: 'finished' });
    const aSaw = contacts(a);
    const bSaw = contacts(b);
    const at = (list: typeof aSaw, kind: string) =>
      list.find((each) => each.kind === kind && each.what === 'Block')?.t;
    // A gripped and let go first; B gripped the same block after, and let it go too.
    expect(at(aSaw, 'grip')).toBeDefined();
    expect(at(aSaw, 'release')).toBeGreaterThan(at(aSaw, 'grip')!);
    expect(at(bSaw, 'grip')).toBeGreaterThan(at(aSaw, 'release')!);
    expect(at(bSaw, 'release')).toBeGreaterThan(at(bSaw, 'grip')!);
    // One block: both robots' frames show it in the same place at the same time.
    for (const t of [1000, 4000, 8000, result.timeMs]) {
      const fromA = objectAt(a, t);
      const fromB = objectAt(b, t);
      expect(Math.abs(fromA.xMm - fromB.xMm)).toBeLessThan(0.001);
      expect(Math.abs(fromA.yMm - fromB.yMm)).toBeLessThan(0.001);
    }
    // B turned left of the mat's x axis (clockwise from facing -x is facing +y) and drove 200 mm:
    // the block ends up the mat, about where B's claw put it down.
    const end = objectAt(b, result.timeMs);
    expect(Math.abs(end.xMm - (DROPPED_X + AHEAD_MM))).toBeLessThan(25);
    expect(end.yMm).toBeGreaterThan(450 + 150);
    expect(end.yMm).toBeLessThan(450 + 320);
    expect(end.zMm).toBeLessThan(25);
    // The robots never met.
    expect(result.touches).toEqual([]);
  });

  it('runs the same every time', async () => {
    const first = await handOver();
    const second = await handOver();
    expect(second.robots.map((robot) => robot.result.frames)).toEqual(
      first.robots.map((robot) => robot.result.frames),
    );
  });

  it('two robots pushing one box from both sides meet it, not each other', async () => {
    // Wider than the open claws, so each claw meets one face of it.
    const heavy = block(700, { massG: 200, lengthMm: 120, widthMm: 120, heightMm: 50 });
    const push = task(['await robot.straight(300)']);
    const result: TeamResult = await team(
      input(push, { xMm: 300, yMm: 450, headingDeg: 0 }, [heavy], 5000),
      input(push, { xMm: 1100, yMm: 450, headingDeg: 180 }, [heavy], 5000),
    );
    const [a, b] = result.robots.map((robot) => robot.result) as [SimResult, SimResult];
    // Each met the box: the same one, in both runs.
    const met = (result: SimResult) =>
      contacts(result).some(
        (each) => each.what === 'Block' && ['push', 'touch', 'stuck'].includes(each.kind),
      );
    expect(met(a)).toBe(true);
    expect(met(b)).toBe(true);
    const box = objectAt(a, result.timeMs);
    const aEnd = a.frames.at(-1)!.pose;
    const bEnd = b.frames.at(-1)!.pose;
    // The box ends between the two robots, standing on the mat, and they never met each other.
    expect(box.xMm).toBeGreaterThan(aEnd.xMm);
    expect(box.xMm).toBeLessThan(bEnd.xMm);
    // Squeezed between two claws it may lean on one, but it is not thrown: its middle stays lower
    // than its height.
    expect(box.zMm).toBeLessThan(50);
    expect(result.touches).toEqual([]);
  });

  it('how long a minute of two claw robots in one world takes to run', async () => {
    const busy = task([
      'while True:',
      '    await robot.straight(200)',
      '    await claw.run_angle(100, -20)',
      '    await claw.run_angle(100, 20)',
      '    await robot.straight(-200)',
    ]);
    const t0 = performance.now();
    const result = await team(
      input(busy, { xMm: 300, yMm: 250, headingDeg: 0 }, [block(900)], 60_000),
      input(busy, { xMm: 300, yMm: 650, headingDeg: 0 }, [block(900)], 60_000),
    );
    const ms = performance.now() - t0;
    expect(result.timeMs).toBe(60_000);
    console.log(`two claw robots in one world, 60 s on the mat: ${Math.round(ms)} ms to run`);
  });
});
