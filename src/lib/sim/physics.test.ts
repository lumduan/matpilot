import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it, vi } from 'vitest';
import type { Solid } from '../physics/world';
import type { SimRobot } from './engine';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';

/** Solid objects and stalls (ADR 0020, step 13a), run in Node with the real engine. */
const load = loadMicroPython as unknown as LoadMicroPython;

// Each test runs a whole simulation, with physics. Alone one takes under a second, but under the
// full suite's load "pushes a light box to the wall" once passed the default 5 s (2026-12-04), so
// they get as long as the Learn levels' runs (../learn/levels.test.ts).
vi.setConfig({ testTimeout: 30_000 });
const loadRapier = async () => {
  const rapier = await import('@dimforge/rapier3d-deterministic-compat');
  await rapier.init();
  return rapier;
};

const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
  outline: { minX: -70, maxX: 130, minY: -60, maxY: 60 },
  heightMm: 100,
};

const HEADER = `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
`;

const box = (extra: Partial<Solid> = {}): Solid => ({
  id: 'b',
  name: 'Box',
  shape: 'box',
  xMm: 600,
  yMm: 450,
  turnDeg: 0,
  lengthMm: 80,
  widthMm: 120,
  heightMm: 60,
  massG: 120,
  fixed: false,
  ...extra,
});

function input(
  code: string,
  options: {
    start?: SimInput['start'];
    solids?: readonly Solid[] | null;
    timeLimitMs?: number;
  } = {},
): SimInput {
  return {
    files: [{ name: 'main.py', code: `${HEADER}${code}` }],
    robot: ROBOT,
    start: options.start ?? { xMm: 300, yMm: 450, headingDeg: 0 },
    timeLimitMs: options.timeLimitMs ?? 8000,
    driveSpeed: null,
    sensors: [],
    mat: { widthMm: 1400, heightMm: 900, pixels: null, objects: [], walls: true },
    physics: options.solids === null ? null : { solids: options.solids ?? [] },
  };
}
const run = (value: SimInput) => runProgram(load, value, { loadRapier });
const printed = (result: Awaited<ReturnType<typeof run>>) =>
  result.events.filter((e) => e.kind === 'print').map((e) => e.text);

describe('solid objects and stalls (ADR 0020, step 13a)', () => {
  it('changes nothing while nothing stops the robot', async () => {
    const code = `robot.straight(300)\nrobot.turn(90)\nrobot.straight(100)\nprint(robot.distance(), robot.angle())\n`;
    const off = await run(input(code, { solids: null }));
    const on = await run(input(code));
    expect(printed(on)).toEqual(printed(off));
    expect(on.frames.at(-1)!.pose).toEqual(off.frames.at(-1)!.pose);
    expect(on.physics).toEqual({ pushable: [], contacts: [] });
  });

  it('a wall stops the robot: its wheels stop, its motors stall, and straight() keeps waiting', async () => {
    const result = await run(
      input(`robot.straight(1500)\nprint("never")\n`, {
        start: { xMm: 1000, yMm: 450, headingDeg: 0 },
        timeLimitMs: 4000,
      }),
    );
    expect(result.end).toEqual({ reason: 'time' });
    expect(printed(result)).toEqual([]);
    const end = result.frames.at(-1)!.pose;
    expect(end.xMm).toBeCloseTo(1400 - 130, 0);
    expect(end.headingDeg).toBeCloseTo(0, 6);
    const stalls = result.physics!.contacts.filter((c) => c.kind === 'stall');
    expect(stalls.map((c) => c.what).sort()).toEqual(['A', 'B', 'drive base']);
  });

  it('squares up on a wall: drive() backwards until the drive base stalls', async () => {
    const result = await run(
      input(
        `robot.drive(-100, 0)
while not robot.stalled():
    wait(10)
s = (left.stalled(), right.stalled())
robot.stop()
print("stalled", s, left.stalled())
`,
        { start: { xMm: 600, yMm: 300, headingDeg: 80 } },
      ),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    // A stopped motor is not stalled (no control is active: FW lib/pbio/src/control.c#L851-L856).
    expect(printed(result)).toEqual(['stalled (True, True) False']);
    const end = result.frames.at(-1)!.pose;
    // Flat against the bottom wall: facing straight up, its back (70 mm behind the axle) on it.
    expect(end.headingDeg).toBeCloseTo(90, 1);
    expect(end.yMm).toBeCloseTo(70, 0);
  });

  it('run_until_stalled() turns a drive wheel until the wall stops it, and gives its angle', async () => {
    const result = await run(
      input(
        `left.run(-300)
b = right.run_until_stalled(-300)
left.stop()
print(b, right.stalled())
`,
        { start: { xMm: 600, yMm: 110, headingDeg: 90 } },
      ),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    // Its back was 40 mm from the wall: 40 mm of a 56 mm wheel is 82 degrees. run_until_stalled()
    // stops the motor, so it is no longer stalled.
    const [angle, stalled] = printed(result)[0]!.split(' ');
    expect(Number(angle)).toBeGreaterThan(-92);
    expect(Number(angle)).toBeLessThan(-75);
    expect(stalled).toBe('False');
    // Its back is on the wall.
    expect(result.frames.at(-1)!.pose.yMm).toBeLessThan(75);
  });

  it('pushes a light box to the wall, where it is stuck', async () => {
    const result = await run(input(`robot.straight(1200)\n`, { solids: [box()] }));
    expect(result.end).toEqual({ reason: 'time' });
    const kinds = result.physics!.contacts.map((c) => `${c.kind} ${c.what}`);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'touch Box',
        'push Box',
        'stuck Box',
        'stall A',
        'stall B',
        'stall drive base',
      ]),
    );
    expect(kinds.indexOf('touch Box')).toBeLessThan(kinds.indexOf('stuck Box'));
    const last = result.frames.at(-1)!;
    const object = last.objects![0]!;
    expect(object.xMm).toBeCloseTo(1400 - 40, -0.5);
    expect(Math.abs(object.yMm - 450)).toBeLessThan(5);
    expect(last.pose.xMm).toBeGreaterThan(1180);
    expect(last.pose.xMm).toBeLessThan(1195);
    expect(result.physics!.pushable.map((s) => s.name)).toEqual(['Box']);
  });

  it('a fixed box stops the robot as a wall does', async () => {
    const result = await run(
      input(`robot.straight(800)\n`, { solids: [box({ fixed: true })], timeLimitMs: 4000 }),
    );
    expect(result.end).toEqual({ reason: 'time' });
    expect(result.frames.at(-1)!.pose.xMm).toBeCloseTo(600 - 40 - 130, 0);
    expect(result.physics!.contacts.map((c) => c.kind)).toEqual(
      expect.arrayContaining(['touch', 'stall']),
    );
    expect(result.physics!.pushable).toEqual([]);
  });

  it('gives the same run twice, to the last digit', async () => {
    const code = `robot.straight(500)\nrobot.turn(40)\nrobot.straight(-200)\n`;
    const solids = [
      box({ yMm: 470 }),
      box({ id: 'c', name: 'Can', shape: 'cylinder', xMm: 800, yMm: 380, lengthMm: 66 }),
    ];
    const a = await run(input(code, { solids }));
    const b = await run(input(code, { solids }));
    expect(a.frames.at(-1)).toEqual(b.frames.at(-1));
    expect(a.physics).toEqual(b.physics);
  });

  it('says what it cannot run', async () => {
    const off = await run(input(`left.run_until_stalled(200)\n`, { solids: null }));
    expect(off.end).toMatchObject({ reason: 'unsupported' });
    expect((off.end as { what: string }).what).toContain('physics off');
    const claw = await run(
      input(
        `from pybricks.pupdevices import Motor\nclaw = Motor(Port.E)\nclaw.run_until_stalled(200)\n`,
      ),
    );
    expect((claw.end as { what: string }).what).toContain('port E');
  });
});
