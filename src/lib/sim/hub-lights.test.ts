import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import { charLights, DARK_LIGHTS, iconLights, IDLE_LIGHTS, numberLights } from '../hub/lights';
import type { SimRobot } from './engine';
import { hubAt, HubLightsRecorder, isLastDisplay, type HubLights } from './hub-lights';
import { MAX_PRINTED } from './output';
import { runProgram, type LoadMicroPython, type SimInput } from './runner';
import { runTeam } from './team';

/** A recorder on a clock of its own. */
function recorder() {
  const clock = { now: 0 };
  const hub = new HubLightsRecorder(() => clock.now);
  return {
    hub,
    at: (now: number, ...command: Parameters<HubLightsRecorder['show']>) => {
      clock.now = now;
      hub.show(...command);
    },
    end: (now: number, endedAt: number | null = null) => {
      clock.now = now;
      return hub.result(endedAt);
    },
  };
}
const times = (hub: HubLights | null) => hub?.lights.map((change) => change.t);
const one = (index: number, value = 100) =>
  DARK_LIGHTS.map((dark, i) => (i === index ? value : dark));

describe('what a run keeps of the hub’s lights', () => {
  it('keeps nothing when the program used neither the lights nor the button', () => {
    const { at, end } = recorder();
    at(0, 'up', 'LEFT');
    at(10, 'something else', 'x');
    expect(end(100)).toBeNull();
  });

  it('keeps each picture from the moment it shows, only when the lights change', () => {
    const { at, end } = recorder();
    at(100, 'icon', 'HAPPY');
    at(200, 'icon', 'HAPPY');
    at(300, 'number', '7');
    at(400, 'char', 'A');
    at(500, 'picture', Array(25).fill('130').join(','));
    at(600, 'off');
    const hub = end(700)!;
    expect(hub.lights).toEqual([
      { t: 100, lights: iconLights('HAPPY') },
      { t: 300, lights: numberLights(7) },
      { t: 400, lights: charLights('A') },
      { t: 500, lights: Array(25).fill(100) },
      { t: 600, lights: DARK_LIGHTS },
    ]);
    expect(hubAt(hub, 99).lights).toEqual(DARK_LIGHTS);
    expect(hubAt(hub, 100).lights).toEqual(iconLights('HAPPY'));
    expect(hubAt(hub, 299.9).lights).toEqual(iconLights('HAPPY'));
    expect(hubAt(hub, 10_000).lights).toEqual(DARK_LIGHTS);
  });

  it('keeps the last of several changes at one moment', () => {
    const { at, end } = recorder();
    at(0, 'icon', 'HEART');
    at(50, 'off');
    at(50, 'pixel', '0', '0', '40');
    at(50, 'pixel', '4', '4', '100');
    at(90, 'off');
    at(90, 'pixel', '0', '0', '40');
    at(90, 'pixel', '4', '4', '100');
    const both = one(0, 40).map((value, i) => (i === 24 ? 100 : value));
    expect(end(100)!.lights).toEqual([
      { t: 0, lights: iconLights('HEART') },
      { t: 50, lights: both },
    ]);
  });

  it('lights one light and leaves the others; none outside the 5 × 5', () => {
    const { at, end } = recorder();
    at(0, 'pixel', '1', '3', '100');
    at(10, 'pixel', '2', '2', '250');
    for (const [row, column] of [
      ['5', '0'],
      ['0', '5'],
      ['-1', '2'],
      ['2', '-1'],
      ['1000', '7'],
    ] as const) {
      at(20, 'pixel', row, column, '100');
    }
    at(30, 'pixel', '1', '3', '0');
    expect(end(40)!.lights).toEqual([
      { t: 0, lights: one(8) },
      { t: 10, lights: one(8).map((value, i) => (i === 12 ? 100 : value)) },
      { t: 30, lights: one(12) },
    ]);
  });

  it('turns what is lit after the hub is turned, not what is lit already', () => {
    const { at, end } = recorder();
    at(0, 'pixel', '0', '0', '100');
    at(10, 'up', 'BOTTOM');
    at(20, 'pixel', '0', '0', '100');
    at(30, 'icon', 'UP');
    const { lights } = end(40)!;
    expect(lights.map((change) => change.t)).toEqual([0, 20, 30]);
    expect(lights[1]!.lights).toEqual(one(0).map((value, i) => (i === 24 ? 100 : value)));
    expect(lights[2]!.lights).toEqual([...iconLights('UP')!].reverse());
  });

  it('runs a text letter by letter, dark between them and after the last', () => {
    const { at, end } = recorder();
    at(1000, 'text', 'Hi', '500', '50');
    const hub = end(5000)!;
    expect(hub.lights).toEqual([
      { t: 1000, lights: charLights('H') },
      { t: 1500, lights: DARK_LIGHTS },
      { t: 1550, lights: charLights('i') },
      { t: 2050, lights: DARK_LIGHTS },
    ]);
  });

  it('goes from letter to letter with no time off, and dark after the last', () => {
    const { at, end } = recorder();
    at(0, 'text', 'abb', '100', '0');
    expect(times(end(1000))).toEqual([0, 100, 300]);
  });

  it('stays dark for a letter the hub has no picture of', () => {
    const { at, end } = recorder();
    at(0, 'text', 'กA', '500', '50');
    const hub = end(5000)!;
    expect(hubAt(hub, 100).lights).toEqual(DARK_LIGHTS);
    expect(hubAt(hub, 600).lights).toEqual(charLights('A'));
  });

  it('gives a newer text the older one’s place, and lets another picture come between', () => {
    const { at, end } = recorder();
    at(0, 'text', 'abc', '500', '50');
    at(600, 'icon', 'HEART');
    at(1200, 'text', 'XY', '500', '50');
    const hub = end(5000)!;
    expect(hubAt(hub, 560).lights).toEqual(charLights('b'));
    expect(hubAt(hub, 700).lights).toEqual(iconLights('HEART'));
    // The running text's own next change: b goes off, c comes, then the new text.
    expect(hubAt(hub, 1060).lights).toEqual(DARK_LIGHTS);
    expect(hubAt(hub, 1150).lights).toEqual(charLights('c'));
    expect(hubAt(hub, 1300).lights).toEqual(charLights('X'));
    expect(times(hub)!.at(-1)).toBe(1200 + 2 * 550 - 50);
  });

  it('leaves the lights as they are when a text is cut short', () => {
    const { at, end } = recorder();
    at(0, 'text', 'abc', '500', '50');
    at(600, 'text-cut');
    expect(hubAt(end(5000)!, 4000).lights).toEqual(charLights('b'));
  });

  it('ends with the program: nothing of a text after it, and the hub’s own picture', () => {
    const { at, end } = recorder();
    at(0, 'button', 'GREEN');
    at(0, 'text', 'abc', '500', '50');
    const hub = end(9000, 700)!;
    expect(times(hub)).toEqual([0, 500, 550]);
    expect(hubAt(hub, 699)).toEqual({ lights: charLights('b'), button: 'GREEN' });
    expect(hubAt(hub, 700)).toEqual({ lights: IDLE_LIGHTS, button: null });
    // Step by step, the program is still at work at its last moment.
    expect(hubAt(hub, 700, true)).toEqual({ lights: charLights('b'), button: 'GREEN' });
  });

  it('keeps so many changes, and says when there were more', () => {
    const { hub, at, end } = recorder();
    for (let i = 0; i < MAX_PRINTED; i += 1) at(i, 'number', String(i % 2));
    expect(hub.cut).toBe(false);
    at(MAX_PRINTED, 'number', '5');
    expect(hub.cut).toBe(true);
    expect(end(MAX_PRINTED + 1)!.lights).toHaveLength(MAX_PRINTED);
  });

  it('never throws, whatever a program asks of its hub', () => {
    const { at, end } = recorder();
    for (const kind of ['icon', 'picture', 'number', 'char', 'text', 'pixel', 'up', 'button']) {
      for (const value of ['', undefined, null, 'x', '1e400', '-5', '1,2,3']) {
        expect(() => at(0, kind, value, value, value), `${kind} ${value}`).not.toThrow();
      }
    }
    at(5, 'button-blink', 'RED', '');
    at(6, 'button-animate', '', '');
    expect(() => hubAt(end(10)!, 7)).not.toThrow();
  });
});

describe('the hub’s button', () => {
  it('lights in a colour, goes dark, blinks and goes through colours', () => {
    const { at, end } = recorder();
    at(0, 'button', 'RED');
    at(100, 'button', 'NONE');
    at(200, 'button-blink', 'BLUE', '100,50');
    at(1000, 'button-animate', 'GREEN,YELLOW', '200');
    const hub = end(5000)!;
    const colour = (t: number) => hubAt(hub, t).button;
    expect(hub.lights).toEqual([]);
    expect([0, 99, 100, 199].map(colour)).toEqual(['RED', 'RED', null, null]);
    expect([200, 299, 300, 349, 350, 450].map(colour)).toEqual([
      'BLUE',
      'BLUE',
      null,
      null,
      'BLUE',
      null,
    ]);
    expect([1000, 1199, 1200, 1400].map(colour)).toEqual(['GREEN', 'GREEN', 'YELLOW', 'GREEN']);
  });

  it('is lit twice in a row when it blinks with an odd count of times, as on the hub', () => {
    const { at, end } = recorder();
    at(0, 'button-blink', 'RED', '100,100,100');
    const hub = end(1000)!;
    expect([50, 150, 250, 350, 450].map((t) => hubAt(hub, t).button)).toEqual([
      'RED',
      null,
      'RED',
      'RED',
      null,
    ]);
  });
});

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
  sensors: [],
  mat: { widthMm: 1000, heightMm: 1000, pixels: null, objects: [] },
});
const HUB = `from pybricks.hubs import PrimeHub
from pybricks.parameters import Color, Icon, Side
from pybricks.tools import multitask, run_task, wait

hub = PrimeHub()
`;
const run = (body: string, timeLimitMs?: number) =>
  runProgram(load, input(HUB + body, timeLimitMs));

describe('a program’s lights in the simulation', () => {
  it('shows a picture, a number and one light, each at its time', async () => {
    const result = await run(`
hub.display.icon(Icon.HEART)
hub.light.on(Color.GREEN)
wait(1000)
hub.display.number(42)
wait(500)
hub.display.off()
hub.display.pixel(0, 4, 60)
hub.light.off()
wait(500)
`);
    expect(result.end).toEqual({ reason: 'finished' });
    const hub = result.hub!;
    expect(hub.endedAt).toBe(2000);
    expect(hubAt(hub, 500)).toEqual({ lights: iconLights('HEART'), button: 'GREEN' });
    expect(hubAt(hub, 1200)).toEqual({ lights: numberLights(42), button: 'GREEN' });
    expect(hubAt(hub, 1700)).toEqual({ lights: one(4, 60), button: null });
    expect(hubAt(hub, 2000)).toEqual({ lights: IDLE_LIGHTS, button: null });
    // The words beside them, one light in the block's own words (from 1).
    expect(result.events.map((event) => event.text)).toEqual([
      'Icon.HEART',
      'Color.GREEN',
      '42',
      'off',
      'light column 5 row 1 at 60 %',
      'off',
    ]);
  });

  it('shows a picture of the program’s own, dimmer lights too', async () => {
    const result = await run(`
hub.display.icon([[0, 100, 0, 100, 0], [0, 0, 0, 0, 0], [0, 0, 50.7, 0, 0], [900, -3, 0, 0, 1], [0, 0, 0, 0, 0]])
wait(10)
`);
    const lights = hubAt(result.hub!, 5).lights;
    expect([lights[1], lights[3], lights[12], lights[15], lights[16], lights[19]]).toEqual([
      100, 100, 50, 100, 0, 1,
    ]);
  });

  it('takes the time a text takes, no more and no less, and shows its letters', async () => {
    const result = await run(`hub.display.text('Hi')\nhub.display.icon(Icon.FULL)\nwait(100)\n`);
    expect(result.timeMs).toBe(1200);
    expect(times(result.hub!)).toEqual([0, 500, 550, 1050, 1100]);
  });

  it('keeps the lights of a program whose time runs out, and the hub’s after an error', async () => {
    const endless = await run(`hub.display.icon(Icon.SAD)\nwhile True:\n    wait(100)\n`, 1000);
    expect(endless.end.reason).toBe('time');
    expect(endless.hub!.endedAt).toBeNull();
    expect(hubAt(endless.hub!, 1000).lights).toEqual(iconLights('SAD'));
    const wrong = await run(`hub.display.icon(Icon.SAD)\nwait(50)\nnot_a_name()\n`);
    expect(wrong.end.reason).toBe('error');
    expect(hubAt(wrong.hub!, 50).lights).toEqual(IDLE_LIGHTS);
  });

  it('cuts a text short with the task it is in, and leaves the letter', async () => {
    const result = await run(`
async def words():
    await hub.display.text('abc')

async def clock():
    await wait(700)

async def main():
    await multitask(words(), clock(), race=True)
    await wait(2000)

run_task(main())
`);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(hubAt(result.hub!, 2000).lights).toEqual(charLights('b'));
  });

  it('goes on, and as long, after a command the hub would refuse', async () => {
    const result = await run(`
hub.display.icon(7)
hub.display.number('x')
hub.display.pixel(9, -1, 500)
hub.light.on(3)
hub.light.blink(Color.RED, 5)
hub.light.animate(9, 'x')
hub.display.orientation(1)
wait(100)
`);
    expect(result.end).toEqual({ reason: 'finished' });
    expect(result.timeMs).toBe(100);
    // A place that is no number stops the program at pixel(), as on the hub (./pybricks.ts).
    const word = await run(`hub.display.pixel('a', 0, 100)\n`);
    expect(word.end.reason).toBe('error');
    expect(word.hub).toBeUndefined();
  });

  it('keeps nothing of a hub whose program lights nothing', async () => {
    const result = await run(`print('hello')\nhub.speaker.beep()\nwait(100)\n`);
    expect('hub' in result).toBe(false);
  });

  it('keeps each robot’s own in a team, until its own program ends', async () => {
    const member = (name: string, body: string) => ({
      name,
      input: input(`${HUB}
async def main():
${body
  .split('\n')
  .map((line) => `    ${line}`)
  .join('\n')}

run_task(main())
`),
    });
    const team = await runTeam(load, [
      member('A', 'hub.display.icon(Icon.HEART)\nawait wait(500)'),
      member('B', 'hub.light.on(Color.RED)\nawait wait(1500)'),
    ]);
    const [a, b] = team.robots.map((robot) => robot.result.hub!);
    expect(team.robots.map((robot) => robot.result.hub!.endedAt)).toEqual(
      team.robots.map((robot) => robot.endedAt),
    );
    expect(hubAt(a!, 100)).toEqual({ lights: iconLights('HEART'), button: null });
    expect(hubAt(a!, 1000)).toEqual({ lights: IDLE_LIGHTS, button: null });
    expect(hubAt(b!, 1000)).toEqual({ lights: DARK_LIGHTS, button: 'RED' });
  });
});

describe('the event whose picture the lights show', () => {
  it('is the last of its moment, whatever else happens then', () => {
    const events = [
      { t: 0, kind: 'display' },
      { t: 5, kind: 'display' },
      { t: 5, kind: 'light' },
      { t: 5, kind: 'display' },
      { t: 5, kind: 'print' },
      { t: 6, kind: 'display' },
    ];
    expect(events.map((_, index) => isLastDisplay(events, index))).toEqual([
      true,
      false,
      false,
      true,
      false,
      true,
    ]);
    expect(isLastDisplay(events, 9)).toBe(false);
  });
});
