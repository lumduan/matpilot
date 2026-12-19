import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PortName } from '../blocks/pybricks';
import type { LiveDevice, LiveReading } from '../devices/live';
import type { ModelChoices } from '../ldraw/apply-model';
import { readLdraw } from '../ldraw/model';
import { robotFromModel, type ModelRobot } from '../ldraw/robot-from-model';
import { realBoxTable } from '../ldraw/test-models';
import {
  LIT_MS,
  STEP_TIMEOUT_MS,
  alsoPluggedIn,
  choicesFromRows,
  driveSizeOnHub,
  foundRows,
  hubDevices,
  hubPortsStep,
  initialHubPorts,
  matchPorts,
  modelDevices,
  motorTypeOf,
  nextQuestion,
  portsSignature,
  resultRows,
  stepsLeft,
  type HubPortsEvent,
  type HubPortsState,
} from './hub-ports';

const table = realBoxTable();
function model(file: string): ModelRobot {
  const text = readFileSync(join(process.cwd(), 'src/lib/ldraw/fixtures', file), 'utf8');
  const read = readLdraw(text, file);
  if (!read.ok) throw new Error(read.message);
  const found = robotFromModel(read.model, table);
  if (!found.ok) throw new Error(found.message);
  return found.robot;
}
const CLAW = model('claw-bot.ldr');
const PARKING = model('claw-bot-parking.ldr');

// What the dialog starts with for a new robot made from the claw robot (ADR 0037, Context).
const CLAW_START: ModelChoices = {
  left: 'A',
  right: 'B',
  motors: [{ port: 'E', name: 'Motor 1' }],
  sensors: ['C', 'D'],
};
const PARKING_START: ModelChoices = {
  ...CLAW_START,
  sensors: ['C', 'D', 'E'],
  motors: [{ port: 'F', name: 'Motor 1' }],
};

const large = (angle = 0): LiveDevice => ({ kind: 'motor', typeId: 49, angle, speed: 0 });
const medium = (angle = 0): LiveDevice => ({ kind: 'motor', typeId: 48, angle, speed: 0 });
const colour = (reflection = 2): LiveDevice => ({
  kind: 'color',
  typeId: 61,
  color: 'NONE',
  reflection,
});
const distance = (mm: number | null = null): LiveDevice => ({
  kind: 'distance',
  typeId: 62,
  distance: mm,
});
const touch = (pressed = false): LiveDevice => ({
  kind: 'force',
  typeId: 63,
  force: pressed ? 5 : 0,
  pressed,
});

type Ports = Partial<Record<PortName, LiveDevice>>;
const without = (ports: Ports, port: PortName): Ports =>
  Object.fromEntries(Object.entries(ports).filter(([key]) => key !== port));
function reading(ports: Ports): LiveReading {
  return {
    ports: {
      A: ports.A ?? null,
      B: ports.B ?? null,
      C: ports.C ?? null,
      D: ports.D ?? null,
      E: ports.E ?? null,
      F: ports.F ?? null,
    },
    tilt: { pitch: 0, roll: 0 },
  };
}

/**
 * The maintainer's claw robot as wired on 2026-12-18 (ADR 0016's amendment): left wheel B, right
 * wheel A, claw D, colour sensors F (left) and E (right). `turn` adds degrees to a port's angle,
 * `cover` sets a colour sensor's reflection.
 */
function claw(turn: Partial<Record<PortName, number>> = {}): Ports {
  const at = (port: PortName, start: number) => start + (turn[port] ?? 0);
  return {
    A: large(at('A', 120)),
    B: large(at('B', 300)),
    D: medium(at('D', 10)),
    E: colour(at('E', 2)),
    F: colour(at('F', 3)),
  };
}

function run(state: HubPortsState, ...events: HubPortsEvent[]): HubPortsState {
  return events.reduce(hubPortsStep, state);
}
const at = (ports: Ports, time: number): HubPortsEvent => ({
  type: 'reading',
  reading: reading(ports),
  at: time,
});

describe('the model’s devices', () => {
  it('lists the claw robot as the dialog does: its wheels, its claw, its colour sensors', () => {
    const devices = modelDevices(CLAW);
    expect(devices.map((device) => [device.tag, device.cls, device.typeId, device.side])).toEqual([
      ['L', 'motor', 49, 'left'],
      ['R', 'motor', 49, 'right'],
      ['M1', 'motor', 48, null],
      ['S1', 'color', 61, 'left'],
      ['S2', 'color', 61, 'right'],
    ]);
    // Each points at its part in the drawings.
    expect(devices.every((device) => device.ref !== null)).toBe(true);
  });

  it('gives the parking robot’s one distance sensor no side: it is the only one', () => {
    const devices = modelDevices(PARKING);
    expect(devices.find((device) => device.cls === 'distance')).toMatchObject({
      tag: 'S3',
      typeId: 62,
      side: null,
      facing: 'forward',
    });
  });

  it('knows the SPIKE motors’ type ids, and no other motor as a robot’s motor type', () => {
    expect([48, 49, 65, 75, null].map(motorTypeOf)).toEqual([
      'spike-medium',
      'spike-large',
      'spike-small',
      null,
      null,
    ]);
  });
});

describe('what the hub sees', () => {
  it('puts each port’s device in a class; a device it cannot read has none', () => {
    const lights: LiveDevice = { kind: 'other', typeId: 64 };
    expect(hubDevices(reading({ ...claw(), C: lights }))).toEqual([
      { port: 'A', cls: 'motor', typeId: 49 },
      { port: 'B', cls: 'motor', typeId: 49 },
      { port: 'C', cls: null, typeId: 64 },
      { port: 'D', cls: 'motor', typeId: 48 },
      { port: 'E', cls: 'color', typeId: 61 },
      { port: 'F', cls: 'color', typeId: 61 },
    ]);
  });

  it('says what is on each port in one string, whatever the readings', () => {
    expect(portsSignature(reading(claw()))).toBe('49 49 - 48 61 61');
    expect(portsSignature(reading(claw({ A: 90, E: 40 })))).toBe('49 49 - 48 61 61');
    expect(portsSignature(reading({ C: { kind: 'other', typeId: 48 } }))).toBe('- - 48? - - -');
  });
});

describe('the match (D3)', () => {
  it('matches the claw robot’s one medium motor at once, and asks about the two of a kind', () => {
    const plan = matchPorts(modelDevices(CLAW), hubDevices(reading(claw())));
    expect(plan.found).toEqual({ M1: { port: 'D', how: 'only' } });
    expect(plan.groups).toEqual([
      { cls: 'motor', needs: ['L', 'R'], cands: ['A', 'B'] },
      { cls: 'color', needs: ['S1', 'S2'], cands: ['E', 'F'] },
    ]);
    expect(plan.missing).toEqual([]);
    expect(plan.extra).toEqual([]);
    // Two steps: the left wheel, then the left colour sensor.
    expect(stepsLeft(plan)).toBe(2);
    expect(nextQuestion(plan)).toEqual({ tag: 'L', cls: 'motor', cands: ['A', 'B'] });
  });

  it('matches one and one of a class at once, even when the motors’ sizes differ', () => {
    // The parking robot's one distance sensor.
    const hub = hubDevices(reading({ ...claw(), C: distance() }));
    expect(matchPorts(modelDevices(PARKING), hub).found.S3).toEqual({ port: 'C', how: 'only' });
    // A model with one motor, a medium one, and a hub with one large motor.
    const one = modelDevices(CLAW).filter((device) => device.tag === 'M1');
    const plan = matchPorts(one, hubDevices(reading({ A: large() })));
    expect(plan.found).toEqual({ M1: { port: 'A', how: 'only' } });
  });

  it('says what the model has and the hub does not, and the other way round', () => {
    // The parking robot with its distance sensor unplugged.
    const missing = matchPorts(modelDevices(PARKING), hubDevices(reading(claw())));
    expect(missing.missing).toEqual(['S3']);
    // The claw robot with a distance sensor on C that the model does not have.
    const extra = matchPorts(modelDevices(CLAW), hubDevices(reading({ ...claw(), C: distance() })));
    expect(extra.extra).toEqual(['C']);
    expect(alsoPluggedIn(extra, hubDevices(reading({ ...claw(), C: distance() })))).toEqual([
      { port: 'C', cls: 'distance', typeId: 62 },
    ]);
  });

  it('lists a device MatPilot’s robots do not use under Also plugged in', () => {
    const hub = hubDevices(reading({ ...claw(), C: { kind: 'other', typeId: 64 } }));
    const plan = matchPorts(modelDevices(CLAW), hub);
    expect(alsoPluggedIn(plan, hub)).toEqual([{ port: 'C', cls: null, typeId: 64 }]);
  });
});

/** The claw robot's panel after the first reading: what the hub sees. */
function seen(ports: Ports = claw(), devices = modelDevices(CLAW)): HubPortsState {
  return run(initialHubPorts(devices), at(ports, 1000));
}

describe('the steps (D4)', () => {
  it('finds the claw robot’s ports with two steps: the left wheel, then the left colour sensor', () => {
    let state = seen();
    expect(state.phase).toBe('sees');
    expect(state.note).toBeNull();
    state = run(state, { type: 'next' });
    expect(state.phase).toBe('step');
    // The first reading is the baseline; the child turns the left wheel (on B) a quarter turn.
    state = run(state, at(claw(), 1100), at(claw({ B: 30 }), 1200));
    expect(state.phase).toBe('step');
    state = run(state, at(claw({ B: 95 }), 1300));
    expect(state.phase).toBe('found');
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
    // The right wheel follows: the one left.
    expect(state.plan!.found).toMatchObject({
      L: { port: 'B', how: 'moved' },
      R: { port: 'A', how: 'left' },
    });
    state = run(state, { type: 'next' });
    expect(nextQuestion(state.plan!)).toEqual({ tag: 'S1', cls: 'color', cands: ['E', 'F'] });
    // A hand under the left colour sensor (on F), then away.
    state = run(state, at(claw(), 2000), at(claw({ F: 35 }), 2150));
    expect(state.lastFound).toMatchObject({ tag: 'S1', port: 'F' });
    expect(state.plan!.found.S2).toEqual({ port: 'E', how: 'left' });
    state = run(state, { type: 'next' });
    expect(state.phase).toBe('result');

    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows.map((row) => [row.device.tag, row.port, row.how, row.was])).toEqual([
      ['L', 'B', 'moved', 'A'],
      ['R', 'A', 'left', 'B'],
      ['M1', 'D', 'only', 'E'],
      ['S1', 'F', 'moved', 'C'],
      ['S2', 'E', 'left', 'D'],
    ]);
    expect(rows.some((row) => row.otherSize)).toBe(false);
    expect(choicesFromRows(CLAW_START, rows)).toEqual({
      left: 'B',
      right: 'A',
      motors: [{ port: 'D', name: 'Motor 1' }],
      sensors: ['F', 'E'],
    });
  });

  it('counts only what moves after the step starts: a wheel turned before does not', () => {
    let state = run(seen(claw({ B: 200 })), { type: 'next' });
    // Its first reading in the step is the baseline, however far the wheel was turned before.
    state = run(state, at(claw({ B: 200 }), 1100), at(claw({ B: 210 }), 1200));
    expect(state.phase).toBe('step');
    expect(state.watch.change).toEqual({ A: 0, B: 10 });
  });

  it('starts the step again when both wheels turned (the robot rolled)', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100));
    state = run(state, at(claw({ A: 60, B: 70 }), 1200));
    expect(state.phase).toBe('step');
    expect(state.watch.message).toBe('more');
    expect(state.watch.base).toBeNull();
    // The next reading is the new baseline: turning the left wheel alone from there finds it.
    state = run(state, at(claw({ A: 60, B: 70 }), 1300), at(claw({ A: 60, B: 140 }), 1400));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
  });

  it('also starts again when one moved and another stirred more than the still threshold', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100));
    state = run(state, at(claw({ A: 20, B: 60 }), 1200));
    expect(state.watch.message).toBe('more');
    // Under 15° is still: then the one that moved is found.
    state = run(state, at(claw(), 1300), at(claw({ A: 10, B: 60 }), 1400));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
  });

  it('says so after 20 seconds with nothing moved, and keeps watching', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 5000));
    state = run(state, { type: 'tick', at: 5000 + STEP_TIMEOUT_MS - 1 });
    expect(state.watch.message).toBeNull();
    state = run(state, { type: 'tick', at: 5000 + STEP_TIMEOUT_MS });
    expect(state.watch.message).toBe('timeout');
    // A turn after the 20 seconds still counts.
    state = run(state, at(claw({ B: 50 }), 26_000));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
  });

  it('Try again starts the step and its 20 seconds again', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 5000));
    state = run(state, { type: 'tick', at: 25_000 }, { type: 'tryAgain' });
    expect(state.watch).toEqual({ base: null, startedAt: null, change: {}, message: null });
    state = run(state, at(claw(), 30_000), { type: 'tick', at: 40_000 });
    expect(state.watch.message).toBeNull();
  });

  it('It is not plugged in: the device is missing, and the one left follows', () => {
    // Only one large motor on the hub (the left wheel's cable is out): A is the right wheel.
    const ports = without(claw(), 'B');
    let state = run(seen(ports), { type: 'next' });
    expect(nextQuestion(state.plan!)).toEqual({ tag: 'L', cls: 'motor', cands: ['A'] });
    state = run(state, at(ports, 2000), { type: 'tick', at: 22_000 }, { type: 'notPlugged' });
    expect(state.plan!.missing).toEqual(['L']);
    expect(state.plan!.found.R).toEqual({ port: 'A', how: 'left' });
    // Next, the colour sensors' step.
    expect(state.phase).toBe('step');
    expect(nextQuestion(state.plan!)!.tag).toBe('S1');
    // The missing wheel takes a port the hub sees empty: not A (the right wheel's now), but B.
    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows[0]).toMatchObject({ port: 'B', how: 'missing', was: 'A', emptyPort: true });
  });

  it('That was the wrong one: the answer is undone and the step watches again', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ A: 90 }), 1200));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'A' });
    state = run(state, { type: 'wrong' });
    expect(state.phase).toBe('step');
    expect(state.plan!.found.L).toBeUndefined();
    expect(state.history).toEqual([]);
    state = run(state, at(claw({ A: 90 }), 1300), at(claw({ A: 90, B: 90 }), 1400));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
  });

  it('watches again from the next reading after a pause (a program ran on the hub)', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100));
    // The robot's program drove the wheels; the reader then read the angles afresh.
    state = run(state, { type: 'paused' }, at(claw({ A: 400, B: 400 }), 9000));
    expect(state.phase).toBe('step');
    expect(state.watch.message).toBeNull();
    state = run(state, at(claw({ A: 400, B: 460 }), 9100));
    expect(state.lastFound).toMatchObject({ tag: 'L', port: 'B' });
  });

  it('a touch sensor is found by a press, a distance sensor by a hand in front', () => {
    const two: Ports = { A: touch(), B: touch(), C: distance(500), D: distance() };
    // Two touch sensors and two distance sensors, as a hand-made list of devices.
    const sensors = ['force', 'force', 'distance', 'distance'].map((cls, index) => ({
      tag: `S${index + 1}`,
      role: 'sensor' as const,
      index,
      cls: cls as 'force' | 'distance',
      typeId: cls === 'force' ? 63 : 62,
      side: index % 2 === 0 ? ('left' as const) : ('right' as const),
      facing: 'forward' as const,
      ref: null,
    }));
    // The distance sensors' step comes first (the classes' order), then the touch sensors'.
    let state = run(seen(two, sensors), { type: 'next' }, at(two, 1100));
    expect(nextQuestion(state.plan!)).toEqual({ tag: 'S3', cls: 'distance', cands: ['C', 'D'] });
    state = run(state, at({ ...two, C: distance(450) }, 1200));
    // 50 mm is not enough.
    expect(state.phase).toBe('step');
    state = run(state, at({ ...two, C: distance(120) }, 1300));
    expect(state.lastFound).toMatchObject({ tag: 'S3', port: 'C' });
    // Nothing in range counts as 2000 mm: a hand in front of D finds it too.
    state = run(state, { type: 'wrong' }, at(two, 1400), at({ ...two, D: distance(300) }, 1500));
    expect(state.lastFound).toMatchObject({ tag: 'S3', port: 'D' });
    state = run(state, { type: 'next' }, at(two, 1600), at({ ...two, B: touch(true) }, 1700));
    expect(state.lastFound).toMatchObject({ tag: 'S1', port: 'B' });
    expect(state.plan!.found.S2).toEqual({ port: 'A', how: 'left' });
  });
});

describe('a lost link and moved cables (D8)', () => {
  it('keeps the answers when the hub sees the same kinds on the same ports', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ B: 90 }), 1200));
    state = run(state, { type: 'next' }, at(claw(), 1300), { type: 'lost' });
    expect(state.phase).toBe('waiting');
    expect(state.lost).toBe(true);
    // Connected again: the angles start afresh, and the step goes on from there.
    state = run(state, at(claw({ A: 500, B: 700 }), 60_000));
    expect(state.phase).toBe('step');
    expect(state.note).toBe('kept');
    expect(state.lost).toBe(false);
    expect(state.plan!.found).toMatchObject({ L: { port: 'B' }, R: { port: 'A' } });
    expect(nextQuestion(state.plan!)!.tag).toBe('S1');
    state = run(state, at(claw({ A: 500, B: 700, F: 40 }), 60_100));
    expect(state.lastFound).toMatchObject({ tag: 'S1', port: 'F' });
  });

  it('starts again when the hub sees other devices after the link came back', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ B: 90 }), 1200));
    state = run(state, { type: 'lost' }, at({ ...claw(), C: distance() }, 50_000));
    expect(state.phase).toBe('sees');
    expect(state.note).toBe('startOver');
    expect(state.plan!.found.L).toBeUndefined();
    expect(state.history).toEqual([]);
  });

  it('keeps a lost link’s place on the result list', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ B: 90 }), 1200));
    state = run(state, { type: 'next' }, at(claw(), 1300), at(claw({ F: 40 }), 1400));
    state = run(state, { type: 'next' }, { type: 'lost' }, at(claw(), 9000));
    expect(state.phase).toBe('result');
    expect(state.note).toBe('kept');
  });

  it('starts again when a cable moves while connected', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ B: 90 }), 1200));
    state = run(state, { type: 'next' }, at(without(claw(), 'E'), 1300));
    expect(state.phase).toBe('sees');
    expect(state.note).toBe('startOver');
    expect(state.history).toEqual([]);
    expect(state.plan!.found).toEqual({ M1: { port: 'D', how: 'only' } });
    expect(state.plan!.groups).toEqual([
      { cls: 'motor', needs: ['L', 'R'], cands: ['A', 'B'] },
      { cls: 'color', needs: ['S1', 'S2'], cands: ['F'] },
    ]);
  });
});

describe('the result (D6)', () => {
  /** Straight to the result: the claw robot as wired, both steps done. */
  function result(ports: Ports = claw(), devices = modelDevices(CLAW)): HubPortsState {
    let state = run(seen(ports, devices), { type: 'next' });
    const base: Ports = ports;
    while (state.phase === 'step') {
      const question = nextQuestion(state.plan!)!;
      // The real robot: the left wheel is B, the left colour sensor F, the right ones A and E.
      const real: Record<string, PortName> = { L: 'B', R: 'A', M1: 'D', S1: 'F', S2: 'E' };
      const port = real[question.tag]!;
      const device = base[port]!;
      const moved: LiveDevice =
        device.kind === 'motor'
          ? { ...device, angle: device.angle + 90 }
          : device.kind === 'color'
            ? { ...device, reflection: device.reflection + 40 }
            : device;
      state = run(
        state,
        at(base, state.now + 100),
        at({ ...base, [port]: moved }, state.now + 200),
      );
      state = run(state, { type: 'next' });
    }
    return state;
  }

  it('lights a row whenever its port moves, for a moment', () => {
    let state = result();
    expect(state.phase).toBe('result');
    state = run(state, at(claw(), 50_000), at(claw({ A: 20 }), 50_100));
    expect(state.lit).toEqual({});
    state = run(state, at(claw({ A: 60 }), 50_200));
    expect(state.lit).toEqual({ A: 50_200 });
    // Covering a sensor lights it; so does taking the hand away.
    state = run(state, at(claw({ A: 60, E: 30 }), 50_300));
    expect(state.lit).toEqual({ A: 50_200, E: 50_300 });
    state = run(state, { type: 'tick', at: 50_200 + LIT_MS });
    expect(state.lit).toEqual({ E: 50_300 });
    state = run(state, at(claw({ A: 60 }), 51_800));
    expect(state.lit).toEqual({ E: 51_800 });
  });

  it('a missing device takes an empty port, preferring the one it had', () => {
    // The parking robot's distance sensor is not plugged in; the dialog had it on E.
    const state = result(claw(), modelDevices(PARKING));
    const rows = resultRows(state.plan!, state.devices, state.hub, PARKING_START);
    const s3 = rows.find((row) => row.device.tag === 'S3')!;
    // E holds a colour sensor on the hub, so it takes C, which is empty.
    expect(s3).toMatchObject({ port: 'C', how: 'missing', was: 'E', emptyPort: true });
    // One that had an empty port keeps it.
    const kept = resultRows(state.plan!, state.devices, state.hub, {
      ...PARKING_START,
      sensors: ['A', 'B', 'C'],
    }).find((row) => row.device.tag === 'S3')!;
    expect(kept).toMatchObject({ port: 'C', was: null, emptyPort: true });
  });

  it('says when no port is empty for a missing device', () => {
    const full: Ports = { ...claw(), C: medium() };
    const state = result(full, modelDevices(PARKING));
    const s3 = resultRows(state.plan!, state.devices, state.hub, PARKING_START).find(
      (row) => row.device.tag === 'S3',
    )!;
    expect(s3).toMatchObject({ how: 'missing', port: 'E', emptyPort: false });
    // The extra medium motor is the claw's or not: told apart by a step, the other is extra.
    expect(state.plan!.extra).toEqual(['C']);
  });

  it('a medium motor on the right wheel keeps the port the child turned, and is said', () => {
    const ports: Ports = { ...claw(), A: medium(120) };
    const state = result(ports);
    expect(state.history).toHaveLength(3);
    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows.slice(0, 3).map((row) => [row.device.tag, row.port, row.otherSize])).toEqual([
      ['L', 'B', false],
      ['R', 'A', true],
      ['M1', 'D', false],
    ]);
    expect(rows[1]!.hubTypeId).toBe(48);
    // One wheel only: no button for the speeds.
    expect(driveSizeOnHub(rows)).toBeNull();
  });

  it('offers the speeds of medium motors when both drive motors are medium', () => {
    const ports: Ports = { ...claw(), A: medium(120), B: medium(300) };
    const state = result(ports);
    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows.slice(0, 3).map((row) => row.port)).toEqual(['B', 'A', 'D']);
    expect(driveSizeOnHub(rows)).toBe('spike-medium');
  });

  it('a Technic angular motor on a wheel is a motor of another size, with no speeds button', () => {
    const angular: LiveDevice = { kind: 'motor', typeId: 75, angle: 120, speed: 0 };
    const state = result({ ...claw(), A: angular, B: { ...angular, angle: 300 } });
    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows[0]).toMatchObject({ port: 'B', otherSize: true, hubTypeId: 75 });
    expect(driveSizeOnHub(rows)).toBeNull();
  });

  it('a touch sensor where the right colour sensor should be is said as both', () => {
    const ports: Ports = { ...claw(), E: touch() };
    const state = result(ports);
    const rows = resultRows(state.plan!, state.devices, state.hub, CLAW_START);
    expect(rows.slice(3).map((row) => [row.device.tag, row.port, row.how])).toEqual([
      ['S1', 'F', 'moved'],
      ['S2', 'C', 'missing'],
    ]);
    expect(alsoPluggedIn(state.plan!, state.hub)).toEqual([
      { port: 'E', cls: 'force', typeId: 63 },
    ]);
  });

  it('Pick by hand keeps only what was found so far', () => {
    let state = run(seen(), { type: 'next' }, at(claw(), 1100), at(claw({ B: 90 }), 1200));
    state = run(state, { type: 'next' });
    const rows = foundRows(resultRows(state.plan!, state.devices, state.hub, CLAW_START));
    expect(rows.map((row) => [row.device.tag, row.port])).toEqual([
      ['L', 'B'],
      ['R', 'A'],
      ['M1', 'D'],
    ]);
    expect(choicesFromRows(CLAW_START, rows)).toEqual({
      ...CLAW_START,
      left: 'B',
      right: 'A',
      motors: [{ port: 'D', name: 'Motor 1' }],
    });
  });
});
