/**
 * The runs played back in ADR 0026's mockup, made by the team runner (research). Skipped unless
 * TEAM_SCENARIOS is a file to write them to.
 */
import { writeFileSync } from 'node:fs';
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { Pose, SimRobot } from './engine';
import type { LoadMicroPython, SimInput } from './runner';
import { runTeam } from './team';
import type { Solid } from '../physics/world';

const OUT = process.env.TEAM_SCENARIOS;
const ROBOT: SimRobot = {
  wheelDiameterMm: 56,
  trackMm: 112,
  left: 'A',
  right: 'B',
  mirrored: 'left',
  motorTopSpeedDegS: 1000,
  outline: { minX: -60, maxX: 60, minY: -50, maxY: 50 },
};
const load = loadMicroPython as unknown as LoadMicroPython;
const MAT = { widthMm: 1600, heightMm: 900 };

const setup = (radio: string) => `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor
from pybricks.robotics import DriveBase
from pybricks.tools import run_task, wait
from pybricks.messaging import BLERadio

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
radio = BLERadio(${radio})
`;

const wall = (name: string, x: number, y: number, length: number, width: number): Solid => ({
  id: name,
  name,
  shape: 'box',
  xMm: x,
  yMm: y,
  turnDeg: 0,
  lengthMm: length,
  widthMm: width,
  heightMm: 100,
  massG: null,
  fixed: true,
});
const LANE = [wall('lane top', 800, 610, 300, 40), wall('lane bottom', 800, 390, 300, 40)];

interface Robot {
  readonly radio: string;
  readonly main: string;
  readonly start: Pose;
}
interface Scenario {
  readonly id: string;
  readonly limitMs: number;
  readonly walls: readonly Solid[];
  readonly robots: readonly [Robot, Robot];
}

const body = (lines: string) =>
  `async def main():\n${lines
    .trim()
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n')}\n\n\nrun_task(main())\n`;

const SCENARIOS: Scenario[] = [
  {
    id: 'two-jobs',
    limitMs: 6000,
    walls: [],
    robots: [
      {
        radio: '',
        main: body('await robot.straight(500)\nawait robot.turn(90)\nawait robot.straight(250)'),
        start: { xMm: 200, yMm: 650, headingDeg: 0 },
      },
      {
        radio: '',
        main: body('await robot.straight(900)'),
        start: { xMm: 200, yMm: 250, headingDeg: 0 },
      },
    ],
  },
  {
    id: 'pass-it-on',
    limitMs: 6000,
    walls: [],
    robots: [
      {
        radio: 'broadcast_channel=1',
        main: body(
          "await robot.straight(500)\nprint('send go')\nawait radio.broadcast('go')\nawait wait(3000)",
        ),
        start: { xMm: 200, yMm: 450, headingDeg: 0 },
      },
      {
        radio: 'observe_channels=[1]',
        main: body(
          "while radio.observe(1) != 'go':\n    await wait(10)\nprint('heard go')\nawait robot.straight(550)",
        ),
        start: { xMm: 900, yMm: 450, headingDeg: 0 },
      },
    ],
  },
  {
    id: 'both-waiting',
    limitMs: 4000,
    walls: [],
    robots: [
      {
        radio: 'broadcast_channel=1, observe_channels=[2]',
        main: body(
          "while radio.observe(2) != 'go':\n    await wait(10)\nprint('heard go')\nawait radio.broadcast('go')\nawait robot.straight(500)",
        ),
        start: { xMm: 200, yMm: 450, headingDeg: 0 },
      },
      {
        radio: 'broadcast_channel=2, observe_channels=[1]',
        main: body(
          "while radio.observe(1) != 'go':\n    await wait(10)\nprint('heard go')\nawait radio.broadcast('go')\nawait robot.straight(550)",
        ),
        start: { xMm: 900, yMm: 450, headingDeg: 0 },
      },
    ],
  },
  {
    id: 'one-lane',
    limitMs: 14000,
    walls: LANE,
    robots: [
      {
        radio: 'broadcast_channel=1',
        main: body(
          "await robot.straight(900)\nawait robot.turn(90)\nawait robot.straight(250)\nprint('send clear')\nawait radio.broadcast('clear')\nawait wait(5000)",
        ),
        start: { xMm: 200, yMm: 500, headingDeg: 0 },
      },
      {
        radio: 'observe_channels=[1]',
        main: body(
          "while radio.observe(1) != 'clear':\n    await wait(10)\nprint('heard clear')\nawait robot.straight(1150)",
        ),
        start: { xMm: 1400, yMm: 500, headingDeg: 180 },
      },
    ],
  },
  {
    id: 'one-lane-no-message',
    limitMs: 8000,
    walls: LANE,
    robots: [
      {
        radio: '',
        main: body('await robot.straight(900)\nawait robot.turn(90)\nawait robot.straight(250)'),
        start: { xMm: 200, yMm: 500, headingDeg: 0 },
      },
      {
        radio: '',
        main: body('await robot.straight(1150)'),
        start: { xMm: 1400, yMm: 500, headingDeg: 180 },
      },
    ],
  },
];

const input = (scenario: Scenario, robot: Robot): SimInput => ({
  files: [{ name: 'main.py', code: `${setup(robot.radio)}\n\n${robot.main}` }],
  robot: ROBOT,
  start: robot.start,
  timeLimitMs: scenario.limitMs,
  driveSpeed: null,
  sensors: [],
  mat: { ...MAT, pixels: null, objects: [], walls: true },
  physics: { solids: [...scenario.walls] },
});

describe.skipIf(!OUT)('the mockup’s runs', () => {
  it('writes them', async () => {
    const all = [];
    for (const scenario of SCENARIOS) {
      const run = await runTeam(
        load,
        scenario.robots.map((robot, i) => ({
          name: i === 0 ? 'robot A' : 'robot B',
          input: input(scenario, robot),
        })),
      );
      all.push({
        id: scenario.id,
        limitMs: scenario.limitMs,
        timeMs: run.timeMs,
        walls: scenario.walls.map(({ name, xMm, yMm, lengthMm, widthMm }) => ({
          name,
          xMm,
          yMm,
          lengthMm,
          widthMm,
        })),
        robots: run.robots.map((robot, i) => ({
          name: robot.name,
          python: input(scenario, scenario.robots[i]!).files[0]!.code,
          end: robot.result.end.reason,
          endedAt: robot.endedAt,
          printed: robot.result.events
            .filter((event) => event.kind === 'print')
            .map(({ t, text }) => ({ t, text })),
          touched: (robot.result.physics?.contacts ?? []).map(({ t, kind, what }) => ({
            t,
            kind,
            what,
          })),
          frames: robot.result.frames
            .filter((frame, j) => j % 2 === 0 || j === robot.result.frames.length - 1)
            .map((frame) => [
              frame.t,
              Math.round(frame.pose.xMm * 10) / 10,
              Math.round(frame.pose.yMm * 10) / 10,
              Math.round(frame.pose.headingDeg * 10) / 10,
            ]),
        })),
      });
    }
    writeFileSync(OUT!, JSON.stringify(all));
    expect(all).toHaveLength(SCENARIOS.length);
  });
});
