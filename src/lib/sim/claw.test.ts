import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it, vi } from 'vitest';
import { readLdraw } from '../ldraw/model';
import { boxRect, movingGeometry, submodelNames, turnedRects } from '../ldraw/moving';
import { robotFromModel } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import type { Solid } from '../physics/world';
import { loadRapier } from './expect-runs';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';

/**
 * Moving parts and a claw's grip (ADR 0020, steps 13c and 13d) with the example claw robot
 * (src/lib/ldraw/fixtures/claw-bot.ldr): two fingers, each a submodel with its origin on its
 * axle, turned by motor E through two meshing 16-tooth gears (ratios 1 and −1). That it would
 * work as built is ../ldraw/claw-build.test.ts.
 */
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
const block = (extra: Partial<Solid> = {}): Solid => ({
  id: 'g',
  name: 'Block',
  shape: 'box',
  // Between the open fingers: its back just ahead of their short arms (56 + 4.3 mm: the 2-hole
  // beam's box, turned 12° with the finger, reaches 0.7 mm further than straight), 32 mm square.
  xMm: 300 + 56 + 4.3 + 0.5 + 16,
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

left = Motor(Port.B, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.A)
robot = DriveBase(left, right, 56, 112)
claw = Motor(Port.E)
`;
const input = (code: string, solids: readonly Solid[]): SimInput => ({
  files: [{ name: 'main.py', code: `${HEADER}${code}` }],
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
  start: { xMm: 300, yMm: 450, headingDeg: 0 },
  timeLimitMs: 12_000,
  driveSpeed: null,
  sensors: [],
  mat: { widthMm: 1400, heightMm: 900, pixels: null, objects: [], walls: true },
  physics: { solids, moving: parts, body },
});
const run = (value: SimInput) =>
  runProgram(loadMicroPython as unknown as LoadMicroPython, value, { loadRapier });
// Each run is a whole simulation with physics. Alone it takes a second or two, but under load
// "closes on the block until the motor stalls" once passed the default 5 s and failed a deploy's
// build (2026-12-11, the machine's load average about 17), so these get as long as ./physics.test.ts.
vi.setConfig({ testTimeout: 30_000 });

describe('moving parts and a claw (ADR 0020, steps 13c and 13d)', () => {
  it('finds the fingers in the model, on their axles', () => {
    expect(submodelNames(read.model)).toEqual(['claw-right.ldr', 'claw-left.ldr']);
    expect(parts.map((part) => [part.name, part.port, part.ratio])).toEqual([
      ['claw-right.ldr', 'E', 1],
      ['claw-left.ldr', 'E', -1],
    ]);
    // The axles: 56 mm ahead, 8 mm right and left (two 16-tooth gears mesh 16 mm apart); the
    // axis points down (LDraw's +Y).
    expect(parts[0]!.point[0]).toBeCloseTo(56, 6);
    expect(parts[0]!.point[1]).toBeCloseTo(-8, 6);
    expect(parts[1]!.point[1]).toBeCloseTo(8, 6);
    expect(parts[0]!.direction).toEqual([0, 0, -1]);
    // Each finger: its axle, gear, two bushes under the 5-hole beam, its 2-hole beam, the pin and
    // the L-shaped beam (a box along each arm, ../ldraw/moving.ts), and the right one's bush under
    // the motor.
    expect(parts.map((part) => part.boxes.length)).toEqual([9, 8]);
    // The body's 74 parts, every pin among them, and the L-shaped beam over the hub as two boxes:
    // the robot is pinned together as it would be built (../ldraw/claw-build.test.ts).
    expect(body).toHaveLength(75);
  });

  it('closes on the block until the motor stalls, carries it, and lets it go', async () => {
    const result = await run(
      input(
        `a = claw.run_until_stalled(-100, then=Stop.HOLD, duty_limit=40)
print("closed", a)
robot.turn(90)
robot.straight(200)
claw.run_angle(100, 40)
robot.straight(-150)
print("done")
`,
        [block()],
      ),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    const said = result.events.filter((e) => e.kind === 'print').map((e) => e.text);
    expect(said[1]).toBe('done');
    // The fingers, drawn open 12° each, reach 2 studs out and 4 forward (3 out until 2026-12-17):
    // their long arms meet the 32 mm block's sides near −19 degrees and squeeze it until they are
    // held (1.5 mm in): the motor stops near −24 degrees, as before.
    const angle = Number(said[0]!.split(' ')[1]);
    expect(angle).toBeLessThan(-12);
    expect(angle).toBeGreaterThan(-32);
    const kinds = result.physics!.contacts.map((c) => `${c.kind} ${c.what}`);
    expect(kinds).toEqual(expect.arrayContaining(['stall E', 'grip Block', 'release Block']));
    expect(kinds.indexOf('grip Block')).toBeLessThan(kinds.indexOf('release Block'));
    // Turned right a quarter and driven 200 mm with the block in the claw: the block is about
    // 78 mm ahead of the axle, below the robot; it stays there when the robot backs away.
    const end = result.frames.at(-1)!;
    const object = end.objects![0]!;
    expect(Math.abs(object.xMm - 300)).toBeLessThan(12);
    expect(object.yMm).toBeGreaterThan(162);
    expect(object.yMm).toBeLessThan(197);
    expect(end.pose.yMm).toBeGreaterThan(380);
    expect(end.parts).toHaveLength(2);
  });

  it('a fixed post in the way holds a finger, and the motor stalls', async () => {
    const post = block({ name: 'Post', fixed: true, yMm: 450 - 22, lengthMm: 12, widthMm: 8 });
    const result = await run(input(`a = claw.run_until_stalled(-100)\nprint(a)\n`, [post]));
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.physics!.contacts.map((c) => c.kind)).toContain('stall');
    expect(result.physics!.contacts.map((c) => c.kind)).not.toContain('grip');
  });
});
