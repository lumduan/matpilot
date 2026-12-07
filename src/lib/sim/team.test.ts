/**
 * Two robots on one mat (ADR 0026, step 16a): each runs its own program in its own MicroPython,
 * handed to run_task (ADR 0025), on one shared clock (./team.ts).
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { Pose, SimRobot } from './engine';
import { runProgram, type LoadMicroPython, type SimInput, type SimResult } from './runner';
import {
  RADIO_DELAY_MS,
  RADIO_TIMEOUT_MS,
  describeRadioData,
  neverTouch,
  runTeam,
  type TeamMember,
  type TeamResult,
} from './team';
import { TEAM_READS_PER_ROUND } from './runner';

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

const SETUP = `from pybricks.parameters import Direction, Port
from pybricks.pupdevices import Motor, UltrasonicSensor
from pybricks.robotics import DriveBase
from pybricks.tools import StopWatch, multitask, run_task, wait
from pybricks.messaging import BLERadio

left = Motor(Port.A, positive_direction=Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
eye = UltrasonicSensor(Port.F)
watch = StopWatch()
`;

const input = (program: string, start: Pose, timeLimitMs = 20_000): SimInput => ({
  files: [{ name: 'main.py', code: `${SETUP}\n${program}` }],
  robot: ROBOT,
  start,
  timeLimitMs,
  driveSpeed: null,
  sensors: [{ type: 'distance', port: 'F', xMm: 60, yMm: 0, facing: 'forward' }],
  mat: {
    widthMm: 2000,
    heightMm: 1000,
    pixels: { width: 1, height: 1, data: new Uint8ClampedArray([255, 255, 255, 255]) },
    objects: [],
    walls: false,
  },
});

const team = (
  a: string,
  b: string,
  timeLimitMs?: number,
  starts?: [Pose, Pose],
  everyRound = false,
) => {
  const [startA, startB] = starts ?? [
    { xMm: 300, yMm: 250, headingDeg: 0 },
    { xMm: 300, yMm: 750, headingDeg: 0 },
  ];
  const members: TeamMember[] = [
    { name: 'robot A', input: input(a, startA, timeLimitMs) },
    { name: 'robot B', input: input(b, startB, timeLimitMs) },
  ];
  return runTeam(load, members, { everyRound });
};

const printed = (result: SimResult) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);
const last = (result: SimResult) => result.frames.at(-1)!.pose;
const ends = (result: SimResult) => result.end.reason;

describe('two robots on one mat', () => {
  it('both drive at the same time: the run takes the longer one’s time', async () => {
    const run = await team(
      `async def main():\n    await robot.straight(300)\n    print('A', watch.time())\nrun_task(main())`,
      `async def main():\n    await robot.straight(600)\n    print('B', watch.time())\nrun_task(main())`,
    );
    const [a, b] = run.robots;
    expect(ends(a!.result)).toBe('finished');
    expect(ends(b!.result)).toBe('finished');
    expect(last(a!.result).xMm).toBeCloseTo(600, 0);
    expect(last(b!.result).xMm).toBeCloseTo(900, 0);
    // Each alone, as the hub runs it.
    const alone = async (mm: number) =>
      (
        await runProgram(
          load,
          input(`robot.straight(${mm})`, { xMm: 300, yMm: 250, headingDeg: 0 }),
        )
      ).timeMs;
    const [shortAlone, longAlone] = [await alone(300), await alone(600)];
    expect(a!.endedAt).toBeLessThan(shortAlone + 20);
    expect(b!.endedAt).toBeLessThan(longAlone + 20);
    expect(b!.endedAt).toBeLessThan(shortAlone + longAlone - 500);
    // One clock: the robots' frames carry the same times.
    expect(a!.result.frames.map((f) => f.t).slice(0, 40)).toEqual(
      b!.result.frames.map((f) => f.t).slice(0, 40),
    );
  });

  it('hands over by radio: B starts one broadcast interval after A says so', async () => {
    const run = await team(
      `radio = BLERadio(broadcast_channel=1)
async def main():
    await robot.straight(300)
    print('said', watch.time())
    await radio.broadcast('ready')
    await wait(2000)
run_task(main())`,
      `radio = BLERadio(observe_channels=[1])
async def main():
    while radio.observe(1) != 'ready':
        await wait(10)
    print('heard', watch.time())
    await robot.straight(300)
run_task(main())`,
    );
    const [a, b] = run.robots;
    const said = Number(printed(a!.result)[0]!.split(' ')[1]);
    const heard = Number(printed(b!.result)[0]!.split(' ')[1]);
    expect(heard - said).toBeGreaterThanOrEqual(RADIO_DELAY_MS);
    expect(heard - said).toBeLessThan(RADIO_DELAY_MS + 20);
    // B stood still until it heard.
    const moved = b!.result.frames.find((f) => f.pose.xMm > 300.5);
    expect(moved!.t).toBeGreaterThanOrEqual(heard);
    expect(last(b!.result).xMm).toBeCloseTo(600, 0);
  });

  it('waits forever when each waits for the other first (a deadlock)', async () => {
    const waitThenSay = (
      hear: number,
      say: number,
    ) => `radio = BLERadio(broadcast_channel=${say}, observe_channels=[${hear}])
async def main():
    while radio.observe(${hear}) != 'go':
        await wait(10)
    await radio.broadcast('go')
    await robot.straight(300)
run_task(main())`;
    const stuck = await team(waitThenSay(2, 1), waitThenSay(1, 2), 5000);
    for (const each of stuck.robots) {
      expect(ends(each.result)).toBe('time');
      expect(each.endedAt).toBeNull();
      expect(last(each.result).xMm).toBeCloseTo(300, 3);
    }
    // One robot speaks first: both get going.
    const fixed = await team(
      `radio = BLERadio(broadcast_channel=1, observe_channels=[2])
async def main():
    await radio.broadcast('go')
    while radio.observe(2) != 'go':
        await wait(10)
    await robot.straight(300)
    await wait(1000)
run_task(main())`,
      waitThenSay(1, 2),
      5000,
    );
    for (const each of fixed.robots) {
      expect(ends(each.result)).toBe('finished');
      expect(last(each.result).xMm).toBeCloseTo(600, 0);
    }
  });

  it('sees the other robot with the distance sensor, and stops before it', async () => {
    const careful = `async def main():
    robot.drive(150, 0)
    while await eye.distance() > 100:
        await wait(10)
    robot.stop()
    print('stopped', watch.time())
run_task(main())`;
    const run = await team(careful, careful, 10_000, [
      { xMm: 300, yMm: 500, headingDeg: 0 },
      { xMm: 1100, yMm: 500, headingDeg: 180 },
    ]);
    const [a, b] = run.robots;
    expect(ends(a!.result)).toBe('finished');
    expect(ends(b!.result)).toBe('finished');
    const gap = last(b!.result).xMm - 60 - (last(a!.result).xMm + 60);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(100);
    // Symmetric: each stopped as far from the middle (700) as the other.
    expect(700 - last(a!.result).xMm).toBeCloseTo(last(b!.result).xMm - 700, 0);
    expect(neverTouch(run)).toEqual({ passed: true, first: null });
  });

  it('meets the other robot as a solid: it cannot drive through it', async () => {
    const blind = `async def main():\n    await robot.straight(500)\nrun_task(main())`;
    const run = await team(blind, blind, 6000, [
      { xMm: 300, yMm: 500, headingDeg: 0 },
      { xMm: 1100, yMm: 500, headingDeg: 180 },
    ]);
    const [a, b] = run.robots;
    const touched = a!.result.physics!.contacts.find((c) => c.what === 'robot B');
    expect(touched).toBeDefined();
    // Once in the team's touches, though each robot noted it.
    expect(run.touches).toEqual([{ at: touched!.t, robots: ['robot A', 'robot B'] }]);
    expect(neverTouch(run)).toEqual({ passed: false, first: run.touches[0] });
    // Never more than a step's overlap.
    for (let i = 0; i < a!.result.frames.length; i++) {
      const gap = b!.result.frames[i]!.pose.xMm - 60 - (a!.result.frames[i]!.pose.xMm + 60);
      expect(gap).toBeGreaterThan(-3);
    }
  });

  it('carries data as Pybricks encodes it: types, 26 bytes, and the 1 s timeout', async () => {
    const run = await team(
      `radio = BLERadio(broadcast_channel=3)
async def main():
    try:
        radio.broadcast('x' * 25)
    except ValueError as error:
        print('too long:', error)
    await radio.broadcast('x' * 24)
    await wait(100)
    await radio.broadcast((True, False, 5, 300, 70000, 1.5, 'go', b'\\x01'))
    await wait(100)
    await radio.broadcast(None)
    print('stopped', watch.time())
    await wait(1500)
run_task(main())`,
      `radio = BLERadio(observe_channels=[3])
async def main():
    seen = []
    while watch.time() < 1800:
        value = radio.observe(3)
        if not seen or value != seen[-1][1]:
            seen.append((watch.time(), value))
        await wait(5)
    for t, value in seen:
        print(t, repr(value))
run_task(main())`,
    );
    const [a, b] = run.robots;
    expect(printed(a!.result)[0]).toBe('too long: payload limited to 26 bytes');
    const stopped = Number(printed(a!.result)[1]!.split(' ')[1]);
    const lines = printed(b!.result);
    expect(lines.map((line) => line.replace(/^\d+ /, ''))).toEqual([
      'None',
      `'${'x'.repeat(24)}'`,
      "(True, False, 5, 300, 70000, 1.5, 'go', b'\\x01')",
      'None',
    ]);
    const lastSeen = Number(lines[3]!.split(' ')[0]);
    expect(lastSeen - stopped).toBeGreaterThan(RADIO_TIMEOUT_MS);
    expect(lastSeen - stopped).toBeLessThan(RADIO_TIMEOUT_MS + RADIO_DELAY_MS + 20);
  });

  it('stops a loop that never waits, which would never let the round end', async () => {
    const run = await team(
      `radio = BLERadio(observe_channels=[1])
async def main():
    while radio.observe(1) != 'go':
        pass
run_task(main())`,
      `async def main():\n    await robot.straight(200)\nrun_task(main())`,
    );
    const [a, b] = run.robots;
    expect(a!.result.end).toEqual({
      reason: 'unsupported',
      what: 'a loop that never waits, in a team of robots',
    });
    expect(a!.endedAt).toBe(0);
    expect(ends(b!.result)).toBe('finished');
    expect(last(b!.result).xMm).toBeCloseTo(500, 0);
    // Reading on is fine for a while: a loop of reads that ends.
    const reads = await team(
      `async def main():
    for i in range(${TEAM_READS_PER_ROUND - 10}):
        robot.distance()
    print('read')
run_task(main())`,
      `async def main():\n    await wait(10)\nrun_task(main())`,
    );
    expect(printed(reads.robots[0]!.result)).toEqual(['read']);
  });

  it('logs each message once, with who heard it and when', async () => {
    const run = await team(
      `radio = BLERadio(broadcast_channel=1)
async def main():
    for i in range(20):
        await radio.broadcast('go')
    await wait(200)
    await radio.broadcast(('red', 3))
    await wait(300)
run_task(main())`,
      `radio = BLERadio(observe_channels=[1])
async def main():
    while radio.observe(1) != ('red', 3):
        await wait(10)
run_task(main())`,
    );
    // Broadcasting the same data again is the same message.
    expect(run.messages.map(({ from, channel, text }) => ({ from, channel, text }))).toEqual([
      { from: 'robot A', channel: 1, text: "'go'" },
      { from: 'robot A', channel: 1, text: "('red', 3)" },
    ]);
    for (const message of run.messages) {
      expect(message.heard).toHaveLength(1);
      expect(message.heard[0]!.by).toBe('robot B');
      expect(message.heard[0]!.at - message.at).toBeGreaterThanOrEqual(RADIO_DELAY_MS);
    }
    expect(run.robots[1]!.endedAt).toBe(run.messages[1]!.heard[0]!.at);
    expect(run.robots.map((robot) => robot.waitingSince)).toEqual([null, null]);
  });

  it('runs the same when a waiting robot skips its turns as when every robot takes every turn', async () => {
    // A newer command on the drive base, from the other part, ends the first part's move at
    // once: the robot must take its turn the round after a command, waiting or not.
    const parts = `async def drive():
    await robot.straight(500)
    print('first move ended', watch.time())

async def takeover():
    await wait(400)
    await robot.straight(-100)
    print('second move ended', watch.time())

async def main():
    await multitask(drive(), takeover())
    await hub.speaker.beep(500, 250)
    await hub.display.text('ok', 100, 20)
    print('done', watch.time())
run_task(main())`;
    const withHub = `from pybricks.hubs import PrimeHub\nhub = PrimeHub()\n${parts}`;
    const listener = `radio = BLERadio(broadcast_channel=2, observe_channels=[1])
async def main():
    seen = 0
    while watch.time() < 3000:
        if await eye.distance() < 300:
            seen += 1
        await wait(30)
    await radio.broadcast(seen)
    print('seen', seen)
run_task(main())`;
    const pair = (everyRound: boolean) => team(withHub, listener, 6000, undefined, everyRound);
    const [fast, slow] = [await pair(false), await pair(true)];
    const whole = (result: TeamResult) => JSON.stringify(result);
    expect(whole(fast)).toBe(whole(slow));
    const lines = printed(fast.robots[0]!.result);
    expect(lines[0]).toMatch(/^first move ended 4\d\d$/);
    expect(lines.at(-1)).toMatch(/^done \d+$/);
  });

  it('shows data as Python would', () => {
    // From the firmware's encoding (./pybricks.ts, MESSAGING): one value, or a tuple.
    expect(describeRadioData('00a2676f')).toBe("'go'");
    expect(describeRadioData('006103')).toBe('3');
    expect(describeRadioData('0020')).toBe('True');
    expect(describeRadioData('2040')).toBe('(True, False)');
    expect(describeRadioData('62ff7f')).toBe('(32767,)');
    expect(describeRadioData('64feffffff')).toBe('(-2,)');
    expect(describeRadioData('840000c03f')).toBe('(1.5,)');
    expect(describeRadioData('840000803f')).toBe('(1.0,)');
    expect(describeRadioData('c2017f')).toBe("(b'\\x01\\x7f',)");
  });

  it('says a program that does not use run_task cannot run in a team', async () => {
    const run = await team(
      `robot.straight(300)`,
      `async def main():\n    await wait(100)\nrun_task(main())`,
    );
    expect(run.robots[0]!.result.end).toEqual({
      reason: 'unsupported',
      what: 'a program that waits outside run_task, in a team of robots',
    });
    expect(ends(run.robots[1]!.result)).toBe('finished');
  });

  it('is the same run every time', async () => {
    const a = `radio = BLERadio(broadcast_channel=1)
async def main():
    await robot.straight(250)
    await robot.turn(90)
    await radio.broadcast(1)
    await wait(500)
run_task(main())`;
    const b = `radio = BLERadio(observe_channels=[1])
async def main():
    while radio.observe(1) is None:
        await wait(10)
    await multitask(robot.straight(200), wait(300))
run_task(main())`;
    const first = await team(a, b);
    const second = await team(a, b);
    expect(JSON.stringify(second.robots.map((r) => r.result.frames))).toBe(
      JSON.stringify(first.robots.map((r) => r.result.frames)),
    );
  });

  it('how long a minute of two robots takes to run', async () => {
    const busy = `async def main():
    while True:
        await robot.straight(200)
        await robot.straight(-200)
run_task(main())`;
    const t0 = performance.now();
    const run = await team(busy, busy, 60_000);
    const ms = performance.now() - t0;
    const t1 = performance.now();
    const alone = await runProgram(
      load,
      input(
        `while True:\n    robot.straight(200)\n    robot.straight(-200)`,
        {
          xMm: 300,
          yMm: 250,
          headingDeg: 0,
        },
        60_000,
      ),
    );
    const aloneMs = performance.now() - t1;
    const t2 = performance.now();
    const asyncAlone = await runProgram(
      load,
      input(busy, { xMm: 300, yMm: 250, headingDeg: 0 }, 60_000),
    );
    const asyncMs = performance.now() - t2;
    const t3 = performance.now();
    const oneInTeam = await runTeam(load, [
      { name: 'robot A', input: input(busy, { xMm: 300, yMm: 250, headingDeg: 0 }, 60_000) },
    ]);
    const oneInTeamMs = performance.now() - t3;
    console.log(
      `60 s on the mat: two robots in a team ${Math.round(ms)} ms; one robot in a team ${Math.round(oneInTeamMs)} ms; one robot with run_task ${Math.round(asyncMs)} ms; one robot without ${Math.round(aloneMs)} ms`,
    );
    expect(asyncAlone.timeMs).toBe(60_000);
    expect(oneInTeam.timeMs).toBe(60_000);
    expect(run.timeMs).toBe(60_000);
    expect(alone.timeMs).toBe(60_000);
  });
});
