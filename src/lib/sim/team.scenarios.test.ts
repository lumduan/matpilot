/**
 * The situations of unit 15's first levels (ADR 0026), as ADR 0026's mockup played them: two jobs,
 * passing a message on, both waiting, and one lane with and without a message. Each runs the fast
 * way, where a waiting robot skips its turn (./team.ts), and with every robot taking every turn:
 * the two runs must be the same. Then what each situation shows. Last, each with a step marker
 * before every line of its programs (ADR 0028, 18b): the same run, apart from the steps.
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { Pose, SimRobot } from './engine';
import type { LoadMicroPython, SimInput } from './runner';
import { ROUND_MS, neverTouch, runTeam, type TeamResult } from './team';
import type { Solid } from '../physics/world';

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

const run = (scenario: Scenario, everyRound = false) =>
  runTeam(
    load,
    scenario.robots.map((robot, i) => ({
      name: i === 0 ? 'robot A' : 'robot B',
      input: input(scenario, robot),
    })),
    { everyRound },
  );

/** Everything a run gives, to compare two runs. */
const whole = (result: TeamResult) => JSON.stringify(result);

/**
 * The scenario with a step marker before every line of main's body, as the marked copy of a block
 * program has (../blocks/step-marks.ts): `_mp_step(n)`, numbered in order.
 */
const withMarkers = (scenario: Scenario): Scenario => {
  let n = 0;
  return {
    ...scenario,
    robots: scenario.robots.map((robot) => ({
      ...robot,
      main: robot.main
        .split('\n')
        .flatMap((line) => {
          const indent = line.length - line.trimStart().length;
          if (indent < 4 || line.trim() === '') return [line];
          return [`${' '.repeat(indent)}_mp_step(${n++})`, line];
        })
        .join('\n'),
    })) as [Robot, Robot],
  };
};

/** The run without its robots' steps. */
const withoutSteps = (result: TeamResult) =>
  JSON.stringify({
    ...result,
    robots: result.robots.map((robot) => {
      const { steps: _steps, stepsCut: _cut, readings: _readings, ...rest } = robot.result;
      void [_steps, _cut, _readings];
      return { ...robot, result: rest };
    }),
  });

const runs = new Map<string, Promise<TeamResult>>();
const fast = (id: string) => {
  const scenario = SCENARIOS.find((each) => each.id === id)!;
  if (!runs.has(id)) runs.set(id, run(scenario));
  return runs.get(id)!;
};
const printed = (result: TeamResult, robot: number) =>
  result.robots[robot]!.result.events.filter((event) => event.kind === 'print');

describe('unit 15’s situations', () => {
  it.each(SCENARIOS.map((scenario) => scenario.id))(
    '%s: the same run when every robot takes every turn',
    async (id) => {
      const scenario = SCENARIOS.find((each) => each.id === id)!;
      expect(whole(await fast(id))).toBe(whole(await run(scenario, true)));
    },
  );

  it('two jobs: both finish, and the run takes the longer one’s time', async () => {
    const result = await fast('two-jobs');
    expect(result.robots.map((robot) => robot.result.end.reason)).toEqual(['finished', 'finished']);
    const last = Math.max(...result.robots.map((robot) => robot.endedAt!));
    // The round the last one ended in still moves every clock on.
    expect(result.timeMs - last).toBeLessThanOrEqual(ROUND_MS);
    expect(neverTouch(result).passed).toBe(true);
  });

  it('pass it on: the review can say who sent "go", and when the other heard it', async () => {
    const result = await fast('pass-it-on');
    expect(result.messages).toHaveLength(1);
    const [go] = result.messages;
    expect(go).toMatchObject({ from: 'robot A', channel: 1, text: "'go'" });
    expect(go!.heard).toHaveLength(1);
    expect(go!.heard[0]!.by).toBe('robot B');
    expect(go!.heard[0]!.at - go!.at).toBeGreaterThanOrEqual(30);
    expect(go!.heard[0]!.at - go!.at).toBeLessThan(50);
    expect(printed(result, 1)[0]!.t).toBe(go!.heard[0]!.at);
  });

  it('both waiting: neither ever moves, and each waited for a message the whole run', async () => {
    const result = await fast('both-waiting');
    for (const robot of result.robots) {
      expect(robot.endedAt).toBeNull();
      expect(robot.result.end.reason).toBe('time');
      expect(robot.waitingSince).toBe(0);
    }
    expect(result.messages).toEqual([]);
  });

  it.each(SCENARIOS.map((scenario) => scenario.id))(
    '%s, with step markers: the same run apart from the steps, which every turn taken keeps (ADR 0028)',
    async (id) => {
      const scenario = withMarkers(SCENARIOS.find((each) => each.id === id)!);
      const marked = await run(scenario);
      expect(withoutSteps(marked)).toBe(whole(await fast(id)));
      // Taking every turn changes nothing, the steps included: a marker only reads.
      expect(whole(marked)).toBe(whole(await run(scenario, true)));
      for (const robot of marked.robots) {
        expect(robot.result.steps!.length).toBeGreaterThan(0);
        expect(robot.result.steps!.every((step) => step.part === 'main')).toBe(true);
      }
    },
  );

  it('one lane: taking turns, they never touch; without the message, they meet', async () => {
    const turns = await fast('one-lane');
    expect(neverTouch(turns)).toEqual({ passed: true, first: null });
    expect(turns.robots.every((robot) => robot.result.end.reason === 'finished')).toBe(true);
    const crash = await fast('one-lane-no-message');
    const touch = neverTouch(crash);
    expect(touch.passed).toBe(false);
    expect(touch.first!.robots).toEqual(['robot A', 'robot B']);
    expect(touch.first!.at).toBeGreaterThan(1000);
    // Neither robot is waiting for a message: they are stuck against each other.
    expect(crash.robots.map((robot) => robot.waitingSince)).toEqual([null, null]);
  });
});
