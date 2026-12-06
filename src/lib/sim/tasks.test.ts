/**
 * Tasks in the simulation (ADR 0025, step 15a): run_task and multitask, run as Pybricks v4.1.3
 * runs them. Several programs here are Pybricks' own tests, ported to the mat: FW
 * tests/virtualhub/multitasking/basic.py and motor_cancel.py at
 * c860b6a00301fb7c6ecd429da11dcb5a6c557c7a (cited in ./pybricks.ts).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { SimRobot } from './engine';
import { runProgram, type LoadMicroPython, type SimInput, type SimResult } from './runner';

const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
};
const load = loadMicroPython as unknown as LoadMicroPython;

const input = (main: string, timeLimitMs = 60_000): SimInput => ({
  files: [{ name: 'main.py', code: main }],
  robot: ROBOT,
  start: { xMm: 500, yMm: 500, headingDeg: 90 },
  timeLimitMs,
  driveSpeed: null,
  sensors: [{ type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' }],
  mat: {
    widthMm: 1000,
    heightMm: 1000,
    pixels: { width: 1, height: 1, data: new Uint8ClampedArray([255, 255, 255, 255]) },
    objects: [],
  },
});

const SETUP = `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import ColorSensor, Motor
from pybricks.robotics import DriveBase
from pybricks.tools import StopWatch, multitask, run_task, wait

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
arm = Motor(Port.E)
eye = ColorSensor(Port.C)
robot = DriveBase(left, right, 56, 112)
watch = StopWatch()
`;

const run = async (program: string, timeLimitMs?: number) =>
  runProgram(load, input(`${SETUP}\n${program}`, timeLimitMs));
const printed = (result: SimResult) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);

describe('tasks on the mat (Pybricks v4.1.3 rules)', () => {
  it('drives and moves the arm at the same time: the program takes the longer one’s time', async () => {
    const together = await run(`
async def drive():
    await robot.straight(300)
    return 'drove'

async def claw():
    await arm.run_angle(500, -180)
    return 'claw'

async def main():
    print(await multitask(drive(), claw()))
    print(watch.time(), robot.distance(), arm.angle())

try:
    run_task(main())
finally:
    robot.stop()
    arm.stop()
`);
    const oneAfterAnother = await run(`
try:
    robot.straight(300)
    arm.run_angle(500, -180)
    print(watch.time(), robot.distance(), arm.angle())
finally:
    robot.stop()
    arm.stop()
`);
    expect(together.end).toEqual({ reason: 'finished' });
    const [results, both] = printed(together);
    expect(results).toBe("('drove', 'claw')");
    const [bothMs, distance, angle] = both!.split(' ').map(Number);
    const [sequentialMs] = printed(oneAfterAnother)[0]!.split(' ').map(Number);
    expect(distance).toBe(300);
    expect(angle).toBe(-180);
    // The claw's time is saved: well under the two one after another.
    expect(bothMs).toBeLessThan(sequentialMs! - 200);
    expect(together.frames.at(-1)!.pose.yMm).toBeCloseTo(800, 0);
  });

  it('with race, the first to finish wins; the others are closed and their moves stop', async () => {
    const result = await run(`
async def long():
    try:
        await arm.run_angle(200, 3600)
    finally:
        print('long closed', arm.angle() < 3600)

async def short():
    await wait(300)
    return 7

async def main():
    print(await multitask(long(), short(), race=True))
    stopped_at = arm.angle()
    await wait(500)
    print('stopped', abs(arm.angle() - stopped_at) < 30, watch.time() < 1000)

run_task(main())
`);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(printed(result)).toEqual(['long closed True', '(None, 7)', 'stopped True True']);
  });

  it('an error in one task closes the others, and is raised (FW basic.py)', async () => {
    const result = await run(`
async def task1():
    try:
        await wait(1000)
    finally:
        print('task1 closed')

async def task2():
    await wait(100)
    raise RuntimeError('task2')

async def main():
    try:
        await multitask(task1(), task2())
    except RuntimeError as e:
        print('RuntimeError', e.args)

run_task(main())
`);
    expect(printed(result)).toEqual(['task1 closed', "RuntimeError ('task2',)"]);
  });

  it('the later command on a motor takes over; the earlier await ends (FW motor_cancel.py)', async () => {
    const result = await run(`
async def par3():
    await arm.run_target(500, 36000)
    print('motor movement awaiting was cancelled', abs(arm.angle() - 36000) > 1000)

async def par4():
    await wait(500)
    print('Going to take over the motor.')
    await arm.run_target(500, 90)
    print('Finished turning after take over.', abs(arm.angle() - 90) < 5)

run_task(multitask(par3(), par4()))
`);
    expect(printed(result)).toEqual([
      'Going to take over the motor.',
      'motor movement awaiting was cancelled True',
      'Finished turning after take over. True',
    ]);
  });

  it('a wheel commanded on its own stops the drive base, whose await ends', async () => {
    const result = await run(`
async def drive():
    await robot.straight(300)
    print('drive ended', robot.distance() < 300)

async def wheel():
    await wait(300)
    await left.run_angle(500, 90)

run_task(multitask(drive(), wheel()))
`);
    expect(printed(result)).toEqual(['drive ended True']);
  });

  it('keeps the rules of the run loop: no nesting, devices made before it', async () => {
    const result = await run(`
async def nothing():
    pass

async def main():
    print('inside', run_task())
    try:
        run_task(nothing())
    except RuntimeError as e:
        print('nested', e)
    try:
        Motor(Port.F)
    except RuntimeError as e:
        print('made', e)
    value = await eye.reflection()
    print('read', type(value) is float or type(value) is int)
    await wait(0)

print('outside', run_task())
run_task(main())
print('after', run_task())
`);
    expect(printed(result)).toEqual([
      'outside False',
      'inside True',
      'nested Run loop already active.',
      'made This can only be called before multitasking starts.',
      'read True',
      'after False',
    ]);
  });

  it('a move without await still starts; Stop runs the program’s finally', async () => {
    const forgotten = await run(`
async def main():
    robot.straight(200)
    await wait(3000)
    print(robot.distance())

run_task(main())
`);
    expect(printed(forgotten)).toEqual(['200']);

    const stopped = await run(
      `
async def main():
    while True:
        await robot.straight(100)

try:
    run_task(main())
finally:
    robot.stop()
    print('stopped')
`,
      2000,
    );
    expect(stopped.end).toEqual({ reason: 'time' });
    expect(printed(stopped).at(-1)).toBe('stopped');
  });
});
