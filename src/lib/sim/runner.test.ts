import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { SimRobot } from './engine';
import { english } from '../i18n/phrase';
import { MAX_PRINTED, MAX_TEXT } from './output';
import {
  MAX_TRACE,
  readTraceback,
  runProgram,
  traceLines,
  type LoadMicroPython,
  type SimInput,
  type SimResult,
} from './runner';

const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
};
const load = loadMicroPython as unknown as LoadMicroPython;

/** A 1000 × 1000 mm mat at 1 px/mm: white, with a black line across at y 600 to 620. */
function linePixels() {
  const data = new Uint8ClampedArray(1000 * 1000 * 4).fill(255);
  for (let row = 1000 - 620; row < 1000 - 600; row += 1) {
    for (let col = 0; col < 1000; col += 1) {
      const i = (row * 1000 + col) * 4;
      data[i] = data[i + 1] = data[i + 2] = 20;
    }
  }
  return { width: 1000, height: 1000, data };
}

const input = (main: string, extra: SimInput['files'] = [], timeLimitMs = 120_000): SimInput => ({
  files: [{ name: 'main.py', code: main }, ...extra],
  robot: ROBOT,
  start: { xMm: 500, yMm: 500, headingDeg: 90 },
  timeLimitMs,
  driveSpeed: null,
  sensors: [
    { type: 'color', port: 'C', xMm: 60, yMm: 0, facing: 'down' },
    { type: 'distance', port: 'D', xMm: 80, yMm: 0, facing: 'forward' },
  ],
  mat: { widthMm: 1000, heightMm: 1000, pixels: linePixels(), objects: [] },
});

const DRIVE = `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import wait, StopWatch

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
`;

describe('a program on the mat', () => {
  it('runs the Python, moving the robot by its own wheels', async () => {
    const result = await runProgram(
      load,
      input(`${DRIVE}
try:
    robot.straight(200)
    robot.turn(90)
    robot.straight(100)
    print("done", robot.distance(), robot.angle())
finally:
    robot.stop()
`),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    const last = result.frames.at(-1)!.pose;
    // Facing +y (90°): 200 mm up, a right turn to face +x, 100 mm right.
    expect(last.xMm).toBeCloseTo(600, 3);
    expect(last.yMm).toBeCloseTo(700, 3);
    expect(last.headingDeg).toBeCloseTo(0, 3);
    expect(result.events.find((event) => event.kind === 'print')?.text).toBe('done 300 90');
    expect(result.programDrive).toEqual({
      wheelDiameterMm: 56,
      trackMm: 112,
      left: 'A',
      right: 'B',
    });
  });

  it('runs every module of a program in tabs', async () => {
    const result = await runProgram(
      load,
      input(
        `${DRIVE}
import shapes
try:
    shapes.square(robot, 100)
finally:
    robot.stop()
`,
        [
          {
            name: 'shapes.py',
            code: 'def square(robot, side):\n    for i in range(4):\n        robot.straight(side)\n        robot.turn(90)\n',
          },
        ],
      ),
    );
    expect(result.end).toEqual({ reason: 'finished' });
    const last = result.frames.at(-1)!.pose;
    expect(last.xMm).toBeCloseTo(500, 3);
    expect(last.yMm).toBeCloseTo(500, 3);
  });

  it('stops at the time limit, running the program’s finally', async () => {
    const result = await runProgram(
      load,
      input(
        `${DRIVE}
try:
    while True:
        robot.drive(100, 0)
        wait(10)
finally:
    robot.stop()
    print("stopped")
`,
        [],
        3000,
      ),
    );
    expect(result.end).toEqual({ reason: 'time' });
    expect(result.timeMs).toBe(3000);
    expect(result.events.at(-1)?.text).toBe('stopped');
  });

  it('times with the stop watch, and reads the mat with its sensors', async () => {
    const result = await runProgram(
      load,
      input(`${DRIVE}
from pybricks.pupdevices import ColorSensor, UltrasonicSensor, ForceSensor
from pybricks.parameters import Color
eye = ColorSensor(Port.C)
sonar = UltrasonicSensor(Port.D)
bump = ForceSensor(Port.E)
timer = StopWatch()
wait(500)
print(timer.time() >= 500, eye.color(), eye.reflection(), sonar.distance(), bump.pressed())
`),
    );
    // The robot at (500, 500) facing up: the colour sensor 60 mm ahead sees white; the
    // distance sensor 80 mm ahead sees the wall at y 1000; no touch sensor on E.
    expect(result.events.map((event) => event.text)).toEqual(['True Color.WHITE 100 420 False']);
    expect(result.sensorsMissing.map(english)).toEqual(['touch sensor on port E']);
  });

  it('sees a solid object, drives up to it and feels it with a touch sensor', async () => {
    const base = input(`${DRIVE}
from pybricks.pupdevices import UltrasonicSensor, ForceSensor
sonar = UltrasonicSensor(Port.D)
bump = ForceSensor(Port.E)
try:
    print("first", sonar.distance())
    robot.drive(150, 0)
    while not bump.pressed():
        wait(10)
    robot.stop()
    print("pressed at", robot.distance(), sonar.distance())
finally:
    robot.stop()
`);
    const result = await runProgram(load, {
      ...base,
      sensors: [...base.sensors, { type: 'force', port: 'E', xMm: 100, yMm: 0, facing: 'forward' }],
      // A box from y 800 up, across the robot's way.
      mat: { ...base.mat, objects: [{ xMm: 400, yMm: 800, widthMm: 200, heightMm: 100 }] },
    });
    const printed = result.events.filter((event) => event.kind === 'print').map((e) => e.text);
    expect(printed[0]).toBe('first 220');
    // The touch sensor 100 mm ahead presses 5 mm before the box: the wheels stop near 195 mm.
    const [, , distance, sonar] = printed[1]!.split(' ');
    expect(Number(distance)).toBeGreaterThanOrEqual(193);
    expect(Number(distance)).toBeLessThanOrEqual(200);
    expect(Number(sonar)).toBeLessThanOrEqual(30);
    expect(result.sensorsMissing).toEqual([]);
  });

  it('picks only from the colours the program allows, and says which sensor is missing', async () => {
    const base = input(`${DRIVE}
from pybricks.pupdevices import ColorSensor, UltrasonicSensor
from pybricks.parameters import Color
eye = ColorSensor(Port.C)
print(eye.detectable_colors() == (Color.RED, Color.YELLOW, Color.GREEN, Color.BLUE, Color.WHITE, Color.NONE))
eye.detectable_colors([Color.BLACK, Color.WHITE])
robot.straight(50)
print(eye.color(), eye.hsv().v < 30)
side = UltrasonicSensor(Port.F)
print(side.distance())
`);
    const result = await runProgram(load, {
      ...base,
      sensors: [...base.sensors, { type: 'distance', port: 'F', xMm: 0, yMm: 0, facing: 'down' }],
    });
    expect(result.events.map((event) => event.text)).toEqual(['True', 'Color.BLACK True', '2000']);
    expect(result.sensorsMissing.map(english)).toEqual([
      'distance sensor looking forward, back, left or right on port F',
    ]);
  });

  it('follows a line: drives until the colour sensor sees black', async () => {
    const result = await runProgram(
      load,
      input(`${DRIVE}
from pybricks.pupdevices import ColorSensor
eye = ColorSensor(Port.C)
try:
    robot.drive(100, 0)
    while eye.reflection() > 50:
        wait(10)
    robot.stop()
    print("black at", robot.distance())
finally:
    robot.stop()
`),
    );
    // The sensor is 60 mm ahead of the wheels and the line starts at y 600: about 40 mm on.
    const printed = result.events.find((event) => event.kind === 'print')!.text;
    const distance = Number(printed.split(' ').at(-1));
    expect(distance).toBeGreaterThanOrEqual(38);
    expect(distance).toBeLessThanOrEqual(44);
  });

  it('says where a Python error is', async () => {
    const result = await runProgram(load, input('x = 1\nprint(y)\n'));
    expect(result.end).toMatchObject({ reason: 'error', file: 'main.py', line: 2 });
    expect((result.end as { message: string }).message).toMatch(/NameError/);
  });

  it('says what the mat cannot run yet', async () => {
    const result = await runProgram(
      load,
      input('from pybricks.iodevices import XboxController\npad = XboxController()\n'),
    );
    expect(result.end).toEqual({ reason: 'unsupported', what: 'the Xbox controller' });
  });

  it('reads tracebacks', () => {
    expect(
      readTraceback(
        'Traceback (most recent call last):\n  File "<stdin>", line 5, in <module>\n  File "/shapes.py", line 3, in square\nNameError: name \'x\' isn\'t defined\n',
      ),
    ).toEqual({ message: "NameError: name 'x' isn't defined", file: 'shapes.py', line: 3 });
    // An error that the simulated pybricks raises is the program's line that called it.
    expect(
      readTraceback(
        'Traceback (most recent call last):\n  File "<stdin>", line 9, in <module>\n  File "/pybricks/hubs.py", line 42, in text\nValueError: Invalid argument\n',
      ),
    ).toEqual({ message: 'ValueError: Invalid argument', file: 'main.py', line: 9 });
  });
});

describe('random numbers', () => {
  const dice = async (randomSeed?: number) => {
    // A file of the program's own draws from the same dice as main.py.
    const program = input(
      `import random
import more
print(random.randint(1, 1000000), more.draw(), random.randint(1, 1000000))
`,
      [
        {
          name: 'more.py',
          code: 'from random import randint\ndef draw():\n    return randint(1, 1000000)\n',
        },
      ],
    );
    const result = await runProgram(
      load,
      randomSeed === undefined ? program : { ...program, randomSeed },
    );
    expect(result.end).toEqual({ reason: 'finished' });
    return result.events.find((event) => event.kind === 'print')!.text;
  };

  it('are the same in every run with the same seed (a Learn level’s), in every file', async () => {
    const first = await dice(6);
    expect(new Set(first.split(' ')).size).toBe(3);
    expect(await dice(6)).toBe(first);
    expect(await dice(7)).not.toBe(first);
  });
});

describe('a program that prints a great deal', () => {
  const printed = (result: SimResult) => result.events.filter((event) => event.kind === 'print');

  it('keeps the first lines a run allows, and says that there were more', async () => {
    const result = await runProgram(
      load,
      input(`for i in range(${MAX_PRINTED + 50}):\n    print(i)\n`),
    );
    expect(printed(result)).toHaveLength(MAX_PRINTED);
    expect(printed(result).at(-1)?.text).toBe(String(MAX_PRINTED - 1));
    expect(result.outputCut).toBe(true);
    expect(result.end).toEqual({ reason: 'finished' });
  }, 60_000);

  it('keeps the start of a very long line, however it is printed', async () => {
    const result = await runProgram(
      load,
      input(`print('a' * 1000000)
for i in range(100000):
    print('b', end='')
print()
print('the end')
`),
    );
    const [first, second, last] = printed(result).map((event) => event.text);
    expect(first).toBe(`${'a'.repeat(MAX_TEXT - 1)}…`);
    expect(second).toBe(`${'b'.repeat(MAX_TEXT - 1)}…`);
    expect(last).toBe('the end');
    expect(result.outputCut).toBe(true);
  }, 60_000);

  it('keeps no more of the hub’s light, display and sound either', async () => {
    const result = await runProgram(
      load,
      input(`import _sim
from pybricks.hubs import PrimeHub
hub = PrimeHub()
_sim.hub_event('display', 'x' * 100000)
for i in range(${MAX_PRINTED + 50}):
    hub.display.number(i % 100)
`),
    );
    expect(result.events).toHaveLength(MAX_PRINTED);
    expect(result.events[0]?.text).toHaveLength(MAX_TEXT);
    expect(result.outputCut).toBe(true);
  }, 60_000);

  it('keeps short what else a program can say in a run', async () => {
    const long = `'x' * 100000`;
    const result = await runProgram(
      load,
      input(`import _sim
for i in range(300):
    _sim.sensor_value(str(i) + ${long}, 'reflection')
_sim.task_event('start', 1, ','.join(['y' * 1000] * 1000), True)
raise ValueError(${long})
`),
    );
    expect(result.end.reason).toBe('error');
    expect(JSON.stringify(result).length).toBeLessThan(100_000);
  }, 60_000);

  it('says nothing about it for a program that does not', async () => {
    const result = await runProgram(load, input(`print('สวัสดี')\nprint('no newline', end='')\n`));
    expect(printed(result).map((event) => event.text)).toEqual(['สวัสดี']);
    expect(result).not.toHaveProperty('outputCut');
  });
});

describe('the lines an error came through', () => {
  it('keeps the lines of the program an error came through, the outermost first', async () => {
    const files = [
      { name: 'main.py', code: 'import shapes\nshapes.square(4)\n' },
      { name: 'shapes.py', code: 'def square(x):\n    print(x / 0)\n' },
    ];
    const result = await runProgram(load, input(files[0]!.code, [files[1]!]));
    expect(result.end).toEqual({
      reason: 'error',
      message: 'ZeroDivisionError: divide by zero',
      file: 'shapes.py',
      line: 2,
    });
    expect(result.trace).toEqual([
      { file: 'main.py', line: 2, code: 'shapes.square(4)' },
      { file: 'shapes.py', line: 2, code: 'print(x / 0)' },
    ]);
    // Never a line of the simulated pybricks, nor a text of the program's quoted in the message.
    expect(
      traceLines(
        'Traceback (most recent call last):\n  File "<stdin>", line 2, in <module>\n  File "/pybricks/hubs.py", line 42, in text\n  File "/_steps.py", line 1, in step\nValueError: invalid syntax: \'File "shapes.py", line 1\'\n',
        files,
      ),
    ).toEqual([{ file: 'main.py', line: 2, code: 'shapes.square(4)' }]);
  });

  it('keeps the last lines of a long traceback, and none when the program ends or is stopped', async () => {
    const deep = await runProgram(load, input('def again(n):\n    again(n + 1)\nagain(0)\n'));
    expect(deep.end).toMatchObject({ reason: 'error' });
    expect(deep.trace?.length).toBe(MAX_TRACE);
    expect(deep.trace?.at(-1)).toMatchObject({ file: 'main.py', code: 'again(n + 1)' });
    const stopped = await runProgram(load, input('raise SystemExit\n'));
    expect(stopped.end).toEqual({ reason: 'finished' });
    expect(stopped.trace).toBeUndefined();
  });
});
