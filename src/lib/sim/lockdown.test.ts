/**
 * The worker's closing off (./lockdown.ts), here on a pretend worker's scope and on Node's own
 * while real Python runs in MicroPython. In a browser, on the page's real worker, it is
 * scripts/e2e/sim_worker.py's.
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { afterEach, describe, expect, it } from 'vitest';
import { loadRapier } from './expect-runs';
import { lockDown, WAYS_OUT } from './lockdown';
import { runProgram, type LoadMicroPython, type SimInput, type SimResult } from './runner';
import { runTeam } from './team';

const load = loadMicroPython as unknown as LoadMicroPython;

/** Node's scope and all it inherits from, and the functions' constructors, as they were. */
function rememberGlobals(): () => void {
  const saved: [object, PropertyDescriptorMap][] = [];
  const note = (each: object) => saved.push([each, Object.getOwnPropertyDescriptors(each)]);
  for (
    let at: object | null = globalThis;
    at !== null && at !== Object.prototype;
    at = Object.getPrototypeOf(at) as object | null
  ) {
    note(at);
  }
  for (const each of [() => 0, async () => 0, function* () {}, async function* () {}]) {
    note(Object.getPrototypeOf(each) as object);
  }
  return () => {
    for (const [each, all] of saved) {
      for (const name of Reflect.ownKeys(all)) {
        const now = Reflect.getOwnPropertyDescriptor(each, name);
        const was = all[name as string]!;
        // MicroPython's own tables have changed since, and stay as they are.
        if (now === undefined || (now.configurable && now.value === undefined)) {
          Reflect.defineProperty(each, name, was);
        }
      }
    }
  };
}

let restore: (() => void) | null = null;
const putBack = () => {
  restore?.();
  restore = null;
};
afterEach(putBack);
/** Closes a scope off; whatever scope it is, this file's own functions change with it. */
const close = (scope?: object) => {
  restore = rememberGlobals();
  lockDown(scope);
};
const closed = { loadRapier, beforeStart: () => close() };

const MOVE = `from pybricks.pupdevices import Motor
from pybricks.parameters import Port, Direction
from pybricks.robotics import DriveBase
left = Motor(Port.A, Direction.COUNTERCLOCKWISE)
right = Motor(Port.B)
robot = DriveBase(left, right, 56, 112)
`;
/** Looks for each way out by its name, on the scope and along its prototypes. */
const LOOK = `import js
found = []
scope = js.globalThis
for name in ${JSON.stringify(WAYS_OUT)}:
    at = scope
    while at is not None and at is not js.Object.prototype:
        if js.Object.prototype.hasOwnProperty.call(at, name) and getattr(at, name) is not None:
            found.append(name)
        at = js.Object.getPrototypeOf(at)
print('found', found)
`;

const input = (code: string, more: Partial<SimInput> = {}): SimInput => ({
  files: [{ name: 'main.py', code }],
  robot: {
    wheelDiameterMm: 56,
    trackMm: 112,
    left: 'A',
    right: 'B',
    mirrored: 'left',
    motorTopSpeedDegS: 1000,
    outline: { minX: -70, maxX: 130, minY: -60, maxY: 60 },
    heightMm: 100,
  },
  start: { xMm: 500, yMm: 500, headingDeg: 0 },
  timeLimitMs: 20_000,
  driveSpeed: null,
  sensors: [],
  mat: { widthMm: 2000, heightMm: 1000, pixels: null, objects: [] },
  ...more,
});
const printed = (result: SimResult) =>
  result.events.filter((event) => event.kind === 'print').map((event) => event.text);

describe('closing off a scope', () => {
  /** A worker's scope: most of what it offers is on its prototypes, as in a browser. */
  function pretendWorker() {
    class EventTargetLike {
      addEventListener() {}
    }
    class WorkerScope extends EventTargetLike {
      get caches() {
        return 'the site’s storage';
      }
      fetch() {}
      importScripts() {}
    }
    class DedicatedScope extends WorkerScope {
      postMessage() {}
    }
    const scope = new DedicatedScope();
    Object.defineProperty(scope, 'fixed', { value: 1, configurable: false, writable: true });
    return Object.assign(scope, { Module: {}, Map, WebSocket: class {}, somethingNew: () => 0 });
  }

  it('takes everything away but the names a run needs, on its prototypes too', () => {
    const scope = pretendWorker();
    close(scope);
    const left = [...WAYS_OUT, 'addEventListener', 'somethingNew', 'fixed'].filter(
      (name) => (scope as unknown as Record<string, unknown>)[name] !== undefined,
    );
    putBack();
    expect(left).toEqual([]);
    expect(Object.keys(scope).sort()).toEqual(['Map', 'Module']);
  });

  it('leaves no way to make code of a text', () => {
    const kinds = [() => 0, async () => 0, function* () {}, async function* () {}];
    const constructors = () => kinds.map((each) => (each as { constructor?: unknown }).constructor);
    expect(constructors().every((each) => typeof each === 'function')).toBe(true);
    close(pretendWorker());
    const after = constructors();
    putBack();
    expect(after).toEqual([undefined, undefined, undefined, undefined]);
    expect(constructors().every((each) => typeof each === 'function')).toBe(true);
  });

  it('refuses to go on when a way out cannot be closed', () => {
    const scope = pretendWorker();
    Object.defineProperty(scope, 'caches', { get: () => 'still here', configurable: false });
    expect(() => close(scope)).toThrow(/could not be closed off: caches/);
  });
});

describe('a program in the closed-off scope', () => {
  it('finds none of the ways out, and runs as before', async () => {
    const code = `${MOVE}robot.straight(200)\nprint(round(robot.distance()))\n`;
    const open = await runProgram(load, input(code));
    const result = await runProgram(load, input(`${code}${LOOK}`), closed);
    putBack();
    expect(printed(result)).toEqual([...printed(open), 'found []']);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.timeMs).toBe(open.timeMs);
  });

  it('would find them without it', async () => {
    const result = await runProgram(load, input(LOOK));
    expect(printed(result)[0]).toMatch(/'fetch'/);
  });

  it('uses the physics engine, tasks, random numbers and time as before', async () => {
    const code = `${MOVE}from pybricks.tools import run_task, multitask, wait, StopWatch
from urandom import randint
async def drive():
    await robot.straight(300)
async def say():
    await wait(10)
    print(1 <= randint(1, 6) <= 6)
watch = StopWatch()
run_task(multitask(drive(), say()))
print(watch.time() > 500)
`;
    const box = {
      name: 'box',
      shape: 'box' as const,
      xMm: 700,
      yMm: 500,
      lengthMm: 40,
      widthMm: 40,
      heightMm: 40,
      turnDeg: 0,
      massG: 20,
      id: 'box',
      fixed: false,
    };
    const world = input(code, { physics: { solids: [box] } });
    const open = await runProgram(load, world, { loadRapier });
    const result = await runProgram(load, world, closed);
    putBack();
    expect(printed(result)).toEqual(['True', 'True']);
    expect(result).toEqual(open);
  });

  it('is every robot’s in a team, whose robots still hear each other', async () => {
    const team = (extra: string) => [
      {
        name: 'robot A',
        input: input(`from pybricks.hubs import PrimeHub
from pybricks.messaging import BLERadio
from pybricks.tools import run_task, wait
radio = BLERadio(broadcast_channel=1, observe_channels=[2])
${extra}
async def main():
    await radio.broadcast('go')
    await wait(1000)
run_task(main())
`),
      },
      {
        name: 'robot B',
        input: input(
          `from pybricks.messaging import BLERadio
from pybricks.tools import run_task, wait
radio = BLERadio(broadcast_channel=2, observe_channels=[1])
${extra}
async def main():
    while radio.observe(1) is None:
        await wait(10)
    print(radio.observe(1))
run_task(main())
`,
          { start: { xMm: 1500, yMm: 500, headingDeg: 0 } },
        ),
      },
    ];
    const open = await runTeam(load, team(''), { loadRapier });
    const result = await runTeam(load, team(LOOK), closed);
    putBack();
    const [a, b] = result.robots.map((robot) => printed(robot.result));
    expect(a).toEqual(['found []']);
    expect(b).toEqual(['found []', ...printed(open.robots[1]!.result)]);
    expect(b).toHaveLength(2);
    expect(result.messages).toEqual(open.messages);
  });
});
