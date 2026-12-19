/**
 * The robot's ports from the hub (docs/adr/0037-ports-from-the-hub.md): which of the LEGO model's
 * motors and sensors is on which of the hub's ports. Pure and framework-agnostic; the hook
 * (src/hooks/useHubPorts.ts) feeds it the live values reader's readings (ADR 0009) and the time.
 *
 * - The classes (D3): motor, colour sensor, distance sensor, touch sensor. Within a class, one
 *   device in the model and one on the hub match at once; among motors, a size the model has once
 *   and the hub has once matches at once. What is left is several of one class.
 * - The steps (D4): for each device not yet clear, the child turns it (a motor) or covers it (a
 *   sensor) while the page watches which candidate port changes; the last one of a class follows
 *   by elimination. `hubPortsStep` is the reducer, given each reading and the time.
 * - The result (D6): one row per device of the model, how its port was found, what it was; what is
 *   missing, extra or another size is said, never filled in silently. `choicesFromRows` makes the
 *   dialog's new `ModelChoices` (D7).
 *
 * Nothing here talks to the hub: the reader only reads (ADR 0009 D1), and these steps only watch
 * its readings.
 */
import { PORTS, type PortName } from '../blocks/pybricks';
import { TYPE_ID } from '../devices/hub-source';
import { NOTHING_IN_RANGE_MM, type LiveDevice, type LiveReading } from '../devices/live';
import type { ModelChoices } from '../ldraw/apply-model';
import type { ModelRobot } from '../ldraw/robot-from-model';
import type { Facing, MotorType, SensorType } from './profile';

/** What matches what (D3): a motor of any size, or a sensor of one kind. */
export type DeviceClass = 'motor' | SensorType;

export const DEVICE_CLASSES: readonly DeviceClass[] = ['motor', 'color', 'distance', 'force'];

/**
 * The type id a SPIKE motor reports as it is plugged in: 48 medium, 49 large, 65 small
 * (pybricks-micropython v4.1.3, lib/lego/lego/lump.h#L428-L486:
 * https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/lego/lego/lump.h#L428-L486).
 * The sensors' ids are `TYPE_ID` in ../devices/hub-source.ts, from the same lines.
 */
export const MOTOR_TYPE_IDS: Readonly<Record<MotorType, number>> = {
  'spike-medium': 48,
  'spike-large': 49,
  'spike-small': 65,
};

const SENSOR_TYPE_IDS: Readonly<Record<SensorType, number>> = {
  color: TYPE_ID.COLOR_SENSOR,
  distance: TYPE_ID.ULTRASONIC_SENSOR,
  force: TYPE_ID.FORCE_SENSOR,
};

/** The robot's motor type for a type id the hub reports, when it is a SPIKE motor's. */
export function motorTypeOf(typeId: number | null): MotorType | null {
  const found = Object.entries(MOTOR_TYPE_IDS).find(([, id]) => id === typeId);
  return found ? (found[0] as MotorType) : null;
}

/**
 * How much a reading must change for a port to count as moved, and under how much the other
 * candidates must stay (ADR 0037 D4: 45° of a motor, 15 points of a colour sensor's reflection,
 * 100 mm of a distance sensor, a touch sensor pressed). Starting values, accepted by the maintainer
 * on 2026-12-19 until hardware checks 57 and 59 set them.
 */
export const MOVED: Readonly<Record<DeviceClass, number>> = {
  motor: 45,
  color: 15,
  distance: 100,
  force: 1,
};
export const STILL: Readonly<Record<DeviceClass, number>> = {
  motor: 15,
  color: 5,
  distance: 30,
  force: 1,
};
/** Nothing moved for this long in a step: Try again, It is not plugged in, Pick by hand (D4). */
export const STEP_TIMEOUT_MS = 20_000;
/** How long a result row stays lit after its port moved (D4, the free check at the end). */
export const LIT_MS = 1500;

export type Side = 'left' | 'right' | 'front' | 'back';

/** A motor or sensor of the model, as the dialog's Ports list has it. */
export interface ModelDevice {
  /** Its tag in the dialog's list and drawings: L, R, M1…, S1…. */
  readonly tag: string;
  /** A drive wheel's motor, another motor, or a sensor. */
  readonly role: 'left' | 'right' | 'motor' | 'sensor';
  /** Its place in `ModelChoices.motors` or `.sensors`; 0 for a wheel. */
  readonly index: number;
  readonly cls: DeviceClass;
  /** The type id its part reports on the hub; `null` for a wheel whose motor the model lacks. */
  readonly typeId: number | null;
  /** Where it is among the model's devices of its class, for the words; `null` when it is alone. */
  readonly side: Side | null;
  /** A sensor's way of looking. */
  readonly facing: Facing | null;
  /** Its part in the drawings (`DrawnPart.ref`), to mark it. */
  readonly ref: { readonly list: 'motors' | 'sensors'; readonly index: number } | null;
}

/** Two devices of a class this far apart (mm) are told apart by where they are. */
const APART_MM = 8;

/** Where each of two sensors of a class is, by the other; `null` when they are not two. */
function sidesOf(points: readonly { xMm: number; yMm: number }[]): (Side | null)[] {
  if (points.length !== 2) return points.map(() => null);
  const [a, b] = points as [{ xMm: number; yMm: number }, { xMm: number; yMm: number }];
  if (Math.abs(a.yMm - b.yMm) >= APART_MM) {
    return a.yMm > b.yMm ? ['left', 'right'] : ['right', 'left'];
  }
  if (Math.abs(a.xMm - b.xMm) >= APART_MM) {
    return a.xMm > b.xMm ? ['front', 'back'] : ['back', 'front'];
  }
  return [null, null];
}

/** The model's motors and sensors, in the dialog's order: L, R, M1…, S1…. */
export function modelDevices(found: ModelRobot): ModelDevice[] {
  const devices: ModelDevice[] = [];
  for (const side of ['left', 'right'] as const) {
    const index = found.motors.findIndex((motor) => motor.drives === side);
    const motor = found.motors[index];
    const type = motor?.motor ?? found.drive.motor;
    devices.push({
      tag: side === 'left' ? 'L' : 'R',
      role: side,
      index: 0,
      cls: 'motor',
      typeId: type ? MOTOR_TYPE_IDS[type] : null,
      side,
      facing: null,
      ref: index >= 0 ? { list: 'motors', index } : null,
    });
  }
  let n = 0;
  found.motors.forEach((motor, index) => {
    if (motor.drives !== null) return;
    devices.push({
      tag: `M${n + 1}`,
      role: 'motor',
      index: n,
      cls: 'motor',
      typeId: MOTOR_TYPE_IDS[motor.motor],
      side: null,
      facing: null,
      ref: { list: 'motors', index },
    });
    n += 1;
  });
  const sides = new Map<number, Side | null>();
  for (const cls of ['color', 'distance', 'force'] as const) {
    const ofClass = found.sensors
      .map((sensor, index) => ({ sensor, index }))
      .filter((each) => each.sensor.sensor === cls);
    sidesOf(ofClass.map((each) => each.sensor)).forEach((side, k) =>
      sides.set(ofClass[k]!.index, side),
    );
  }
  found.sensors.forEach((sensor, index) => {
    devices.push({
      tag: `S${index + 1}`,
      role: 'sensor',
      index,
      cls: sensor.sensor,
      typeId: SENSOR_TYPE_IDS[sensor.sensor],
      side: sides.get(index) ?? null,
      facing: sensor.facing,
      ref: { list: 'sensors', index },
    });
  });
  return devices;
}

/** A device the hub sees on a port. */
export interface HubDevice {
  readonly port: PortName;
  /** `null`: a device MatPilot's robots do not use, or one the reader names but cannot read. */
  readonly cls: DeviceClass | null;
  readonly typeId: number;
}

const CLASS_OF_KIND: Readonly<Record<LiveDevice['kind'], DeviceClass | null>> = {
  motor: 'motor',
  color: 'color',
  distance: 'distance',
  force: 'force',
  other: null,
};

/** What the hub sees on its six ports, from one reading. */
export function hubDevices(reading: LiveReading): HubDevice[] {
  return PORTS.flatMap((port) => {
    const device = reading.ports[port];
    return device ? [{ port, cls: CLASS_OF_KIND[device.kind], typeId: device.typeId }] : [];
  });
}

/** What is on each port, as one string: the steps' answers stand only while it stays the same. */
export function portsSignature(reading: LiveReading): string {
  return PORTS.map((port) => {
    const device = reading.ports[port];
    return device ? `${device.typeId}${device.kind === 'other' ? '?' : ''}` : '-';
  }).join(' ');
}

/** The number a step watches: a motor's angle, a sensor's reflection, distance or press. */
export function watchedValue(device: LiveDevice | null): number | null {
  if (!device) return null;
  switch (device.kind) {
    case 'motor':
      return device.angle;
    case 'color':
      return device.reflection;
    case 'distance':
      return device.distance ?? NOTHING_IN_RANGE_MM;
    case 'force':
      return device.pressed ? 1 : 0;
    case 'other':
      return null;
  }
}

/** How a device's port was found (D6). */
export type How = 'only' | 'moved' | 'left' | 'missing';

export interface FoundPort {
  readonly port: PortName;
  readonly how: Exclude<How, 'missing'>;
}

/** Several devices of one class and their candidate ports: the child tells them apart. */
export interface Group {
  readonly cls: DeviceClass;
  /** The devices' tags, in the order they are asked about. */
  readonly needs: readonly string[];
  readonly cands: readonly PortName[];
}

export interface Plan {
  /** By tag. */
  readonly found: Readonly<Record<string, FoundPort>>;
  readonly groups: readonly Group[];
  /** In the model, not on the hub. */
  readonly missing: readonly string[];
  /** On the hub in a class the model has no device left for. */
  readonly extra: readonly PortName[];
}

interface Work {
  found: Record<string, FoundPort>;
  groups: Group[];
  missing: string[];
  extra: PortName[];
}

/** Among motors, a size the devices have once and the ports have once: they match. */
function bySize(
  group: Group,
  devices: readonly ModelDevice[],
  hub: readonly HubDevice[],
  how: FoundPort['how'],
  found: Record<string, FoundPort>,
): Group {
  if (group.cls !== 'motor') return group;
  let { needs, cands } = group;
  const typeOf = (tag: string) => devices.find((device) => device.tag === tag)?.typeId ?? null;
  const typeAt = (port: PortName) => hub.find((device) => device.port === port)?.typeId ?? null;
  const sizes = [...new Set(needs.map(typeOf))].filter((type) => type !== null);
  for (const size of sizes) {
    const these = needs.filter((tag) => typeOf(tag) === size);
    const there = cands.filter((port) => typeAt(port) === size);
    if (these.length === 1 && there.length === 1) {
      found[these[0]!] = { port: there[0]!, how };
      needs = needs.filter((tag) => tag !== these[0]);
      cands = cands.filter((port) => port !== there[0]);
    }
  }
  return { ...group, needs, cands };
}

/** What follows by itself once a group changes: by size, the one left, missing, extra. */
function settle(work: Work, devices: readonly ModelDevice[], hub: readonly HubDevice[]): Plan {
  const groups: Group[] = [];
  for (const before of work.groups) {
    const group = bySize(before, devices, hub, 'left', work.found);
    if (group.needs.length === 1 && group.cands.length === 1) {
      work.found[group.needs[0]!] = { port: group.cands[0]!, how: 'left' };
    } else if (group.needs.length > 0 && group.cands.length === 0) {
      work.missing.push(...group.needs);
    } else if (group.needs.length === 0 && group.cands.length > 0) {
      work.extra.push(...group.cands);
    } else if (group.needs.length > 0) {
      groups.push(group);
    }
  }
  return { found: work.found, groups, missing: work.missing, extra: work.extra };
}

function working(plan: Plan): Work {
  return {
    found: { ...plan.found },
    groups: [...plan.groups],
    missing: [...plan.missing],
    extra: [...plan.extra],
  };
}

/**
 * The match at the start (D3): within each class, one and one match at once ("the only …"), and
 * among motors a size the model has once and the hub has once; what is left is a group the child
 * tells apart.
 */
export function matchPorts(devices: readonly ModelDevice[], hub: readonly HubDevice[]): Plan {
  const work: Work = { found: {}, groups: [], missing: [], extra: [] };
  for (const cls of DEVICE_CLASSES) {
    const start: Group = {
      cls,
      needs: devices.filter((device) => device.cls === cls).map((device) => device.tag),
      cands: hub.filter((device) => device.cls === cls).map((device) => device.port),
    };
    const group = bySize(start, devices, hub, 'only', work.found);
    if (group.needs.length === 1 && group.cands.length === 1) {
      work.found[group.needs[0]!] = { port: group.cands[0]!, how: 'only' };
    } else if (group.needs.length > 0 && group.cands.length > 0) {
      work.groups.push(group);
    } else {
      work.missing.push(...group.needs);
      work.extra.push(...group.cands);
    }
  }
  return { found: work.found, groups: work.groups, missing: work.missing, extra: work.extra };
}

/** The device the next step asks about, with the ports it may be on; `null` when none is left. */
export interface Question {
  readonly tag: string;
  readonly cls: DeviceClass;
  readonly cands: readonly PortName[];
}

export function nextQuestion(plan: Plan): Question | null {
  const group = plan.groups[0];
  if (!group) return null;
  return { tag: group.needs[0]!, cls: group.cls, cands: group.cands };
}

/** How many steps are still to come, at most: one per device, the last of each group by elimination. */
export function stepsLeft(plan: Plan): number {
  return plan.groups.reduce((sum, group) => {
    const pairs = Math.min(group.needs.length, group.cands.length);
    return sum + Math.max(0, pairs - (group.needs.length === group.cands.length ? 1 : 0));
  }, 0);
}

/** The step's device is on `port`: the child moved it. */
export function answerStep(
  plan: Plan,
  port: PortName,
  devices: readonly ModelDevice[],
  hub: readonly HubDevice[],
): Plan {
  const question = nextQuestion(plan);
  if (!question) return plan;
  const work = working(plan);
  work.found[question.tag] = { port, how: 'moved' };
  const [group, ...rest] = work.groups;
  work.groups = [
    {
      ...group!,
      needs: group!.needs.filter((tag) => tag !== question.tag),
      cands: group!.cands.filter((each) => each !== port),
    },
    ...rest,
  ];
  return settle(work, devices, hub);
}

/** The step's device is not plugged in (D4: after 20 seconds, It is not plugged in). */
export function notPluggedIn(
  plan: Plan,
  devices: readonly ModelDevice[],
  hub: readonly HubDevice[],
): Plan {
  const question = nextQuestion(plan);
  if (!question) return plan;
  const work = working(plan);
  work.missing.push(question.tag);
  const [group, ...rest] = work.groups;
  work.groups = [{ ...group!, needs: group!.needs.filter((tag) => tag !== question.tag) }, ...rest];
  return settle(work, devices, hub);
}

/** The panel's place in the flow. */
export type Phase =
  /** No reading yet: connecting, reading the ports, or the link was lost. */
  | 'waiting'
  /** What the hub sees on each port. */
  | 'sees'
  /** Watching the candidates while the child moves one device. */
  | 'step'
  /** A step found its port: Next, or That was the wrong one. */
  | 'found'
  /** The result list. */
  | 'result';

export interface Watch {
  /** The candidates' readings when the step started; `null` until its first reading. */
  readonly base: Readonly<Partial<Record<PortName, number>>> | null;
  readonly startedAt: number | null;
  /** The largest change from `base` seen so far. */
  readonly change: Readonly<Partial<Record<PortName, number>>>;
  /** More than one candidate moved (the step started again), or nothing moved in time. */
  readonly message: 'more' | 'timeout' | null;
}

const FRESH_WATCH: Watch = { base: null, startedAt: null, change: {}, message: null };

export interface HubPortsState {
  readonly devices: readonly ModelDevice[];
  readonly phase: Phase;
  /** What the hub sees, from the first reading (or the first after a change of cables). */
  readonly hub: readonly HubDevice[];
  readonly signature: string | null;
  readonly plan: Plan | null;
  /** The plan before each step's answer, oldest first: That was the wrong one, and "Step n". */
  readonly history: readonly Plan[];
  readonly watch: Watch;
  /** In `found`: the device just found, and the plan before it. */
  readonly lastFound: {
    readonly tag: string;
    readonly port: PortName;
    readonly before: Plan;
  } | null;
  readonly reading: LiveReading | null;
  /** The time of the last event that had one (ms). */
  readonly now: number;
  /** Said once after a new reading of the ports (D8: after a lost link, or cables moved). */
  readonly note: 'kept' | 'startOver' | null;
  /** The link was lost; the panel offers Connect hub again. */
  readonly lost: boolean;
  /** Where to go on after a lost link, if the hub sees the same kinds on the same ports. */
  readonly resume: {
    readonly signature: string;
    readonly phase: 'sees' | 'step' | 'result';
    readonly plan: Plan;
    readonly history: readonly Plan[];
  } | null;
  /** The result list's readings to compare with, for the rows that light up. */
  readonly rest: Readonly<Partial<Record<PortName, number>>> | null;
  /** When each port last moved, on the result list. */
  readonly lit: Readonly<Partial<Record<PortName, number>>>;
}

export function initialHubPorts(devices: readonly ModelDevice[]): HubPortsState {
  return {
    devices,
    phase: 'waiting',
    hub: [],
    signature: null,
    plan: null,
    history: [],
    watch: FRESH_WATCH,
    lastFound: null,
    reading: null,
    now: 0,
    note: null,
    lost: false,
    resume: null,
    rest: null,
    lit: {},
  };
}

export type HubPortsEvent =
  /** A reading of the live values reader, and when it came (ms, any clock that only goes up). */
  | { readonly type: 'reading'; readonly reading: LiveReading; readonly at: number }
  /** The time passes (for the 20 seconds and the lit rows). */
  | { readonly type: 'tick'; readonly at: number }
  /**
   * The readings stopped for a while: a program runs on the hub (ADR 0009 D3), or the reader
   * ended. A step starts its watch again from the next reading: the program may have turned the
   * motors, and the reader's next session reads the angles afresh.
   */
  | { readonly type: 'paused' }
  /** The link to the hub was lost or closed. */
  | { readonly type: 'lost' }
  /** From what the hub sees, or a step found: the next step, or the result. */
  | { readonly type: 'next' }
  /** That was the wrong one: undo the step's answer and watch again. */
  | { readonly type: 'wrong' }
  | { readonly type: 'tryAgain' }
  /** It is not plugged in: the step's device is not on the hub. */
  | { readonly type: 'notPlugged' };

/** The step's or the result's readings, by port. */
function valuesAt(
  reading: LiveReading,
  ports: readonly PortName[],
): Partial<Record<PortName, number>> {
  const values: Partial<Record<PortName, number>> = {};
  for (const port of ports) {
    const value = watchedValue(reading.ports[port]);
    if (value !== null) values[port] = value;
  }
  return values;
}

/** The step of the next question, or the result. */
function goOn(state: HubPortsState, plan: Plan, history: readonly Plan[]): HubPortsState {
  const step = nextQuestion(plan) !== null;
  return {
    ...state,
    plan,
    history,
    phase: step ? 'step' : 'result',
    watch: FRESH_WATCH,
    lastFound: null,
    note: null,
    rest: null,
    lit: {},
  };
}

/** A first reading of the ports: the match, or the answers kept after a lost link. */
function begin(state: HubPortsState, reading: LiveReading, at: number): HubPortsState {
  const signature = portsSignature(reading);
  const hub = hubDevices(reading);
  const resume = state.resume;
  if (resume && resume.signature === signature) {
    const kept = goOn({ ...state, hub, signature }, resume.plan, resume.history);
    return watchReading(
      {
        ...kept,
        phase: resume.phase === 'sees' ? 'sees' : kept.phase,
        note: 'kept',
        lost: false,
        resume: null,
        reading,
        now: at,
      },
      reading,
      at,
    );
  }
  return {
    ...state,
    hub,
    signature,
    plan: matchPorts(state.devices, hub),
    history: [],
    phase: 'sees',
    watch: FRESH_WATCH,
    lastFound: null,
    note: resume || state.signature !== null ? 'startOver' : null,
    lost: false,
    resume: null,
    rest: null,
    lit: {},
    reading,
    now: at,
  };
}

/** A step's reading: the largest change of each candidate, and whether one, or more, moved. */
function stepReading(state: HubPortsState, reading: LiveReading, at: number): HubPortsState {
  const question = state.plan && nextQuestion(state.plan);
  if (!question || !state.plan) return state;
  const now = valuesAt(reading, question.cands);
  const watch = state.watch;
  if (watch.base === null) {
    return {
      ...state,
      watch: { base: now, startedAt: at, change: {}, message: watch.message },
    };
  }
  const change: Partial<Record<PortName, number>> = { ...watch.change };
  for (const port of question.cands) {
    const from = watch.base[port];
    const value = now[port];
    if (from === undefined || value === undefined) continue;
    change[port] = Math.max(change[port] ?? 0, Math.abs(value - from));
  }
  const moved = question.cands.filter((port) => (change[port] ?? 0) >= MOVED[question.cls]);
  const stirred = question.cands.filter(
    (port) => !moved.includes(port) && (change[port] ?? 0) >= STILL[question.cls],
  );
  if (moved.length > 1 || (moved.length === 1 && stirred.length > 0)) {
    // More than one moved (the robot rolled): the step starts again from the next reading.
    return { ...state, watch: { ...FRESH_WATCH, message: 'more' } };
  }
  if (moved.length === 1) {
    const port = moved[0]!;
    return {
      ...state,
      phase: 'found',
      plan: answerStep(state.plan, port, state.devices, state.hub),
      history: [...state.history, state.plan],
      lastFound: { tag: question.tag, port, before: state.plan },
      watch: FRESH_WATCH,
    };
  }
  return timedOut({ ...state, watch: { ...watch, change } }, at);
}

/** Nothing moved for STEP_TIMEOUT_MS since the step's first reading. */
function timedOut(state: HubPortsState, at: number): HubPortsState {
  const { watch } = state;
  if (
    state.phase !== 'step' ||
    watch.startedAt === null ||
    watch.message === 'timeout' ||
    at - watch.startedAt < STEP_TIMEOUT_MS
  ) {
    return state;
  }
  return { ...state, watch: { ...watch, message: 'timeout' } };
}

/** The result list's reading: a port that moved lights its row (D4, the free check). */
function resultReading(state: HubPortsState, reading: LiveReading, at: number): HubPortsState {
  const ports = state.hub.filter((device) => device.cls !== null).map((device) => device.port);
  const now = valuesAt(reading, ports);
  if (state.rest === null) return { ...state, rest: now };
  const rest = { ...state.rest };
  const lit = { ...state.lit };
  for (const device of state.hub) {
    if (device.cls === null) continue;
    const from = rest[device.port];
    const value = now[device.port];
    if (value === undefined) continue;
    if (from === undefined) {
      rest[device.port] = value;
    } else if (Math.abs(value - from) >= MOVED[device.cls]) {
      lit[device.port] = at;
      rest[device.port] = value;
    }
  }
  return { ...state, rest, lit };
}

function watchReading(state: HubPortsState, reading: LiveReading, at: number): HubPortsState {
  if (state.phase === 'step') return stepReading(state, reading, at);
  if (state.phase === 'result') return resultReading(state, reading, at);
  return state;
}

/**
 * The steps' reducer (D9): given each reading and the time, and what the child presses, where the
 * panel is and what it has found. Pure: the hook gives it the time.
 */
export function hubPortsStep(state: HubPortsState, event: HubPortsEvent): HubPortsState {
  switch (event.type) {
    case 'reading': {
      const { reading, at } = event;
      if (state.phase === 'waiting') return begin(state, reading, at);
      if (portsSignature(reading) !== state.signature) {
        // A cable moved while connected: the answers no longer stand (D8).
        return begin({ ...state, resume: null }, reading, at);
      }
      return watchReading({ ...state, reading, now: at }, reading, at);
    }
    case 'tick': {
      const lit = Object.fromEntries(
        Object.entries(state.lit).filter(([, when]) => event.at - when < LIT_MS),
      );
      return timedOut(
        {
          ...state,
          now: event.at,
          lit: Object.keys(lit).length === Object.keys(state.lit).length ? state.lit : lit,
        },
        event.at,
      );
    }
    case 'paused':
      if (state.watch === FRESH_WATCH && state.rest === null) return state;
      return { ...state, watch: FRESH_WATCH, rest: null };
    case 'lost': {
      if (state.phase === 'waiting') return state.lost ? state : { ...state, lost: true };
      const plan = state.plan!;
      const phase =
        state.phase === 'sees' ? 'sees' : nextQuestion(plan) !== null ? 'step' : 'result';
      return {
        ...state,
        phase: 'waiting',
        lost: true,
        resume: { signature: state.signature!, phase, plan, history: state.history },
        watch: FRESH_WATCH,
        lastFound: null,
        reading: null,
        note: null,
        rest: null,
        lit: {},
      };
    }
    case 'next':
      if ((state.phase !== 'sees' && state.phase !== 'found') || !state.plan) return state;
      return goOn(state, state.plan, state.history);
    case 'wrong': {
      if (state.phase !== 'found' || !state.lastFound) return state;
      return goOn(state, state.lastFound.before, state.history.slice(0, -1));
    }
    case 'tryAgain':
      if (state.phase !== 'step') return state;
      return { ...state, watch: FRESH_WATCH };
    case 'notPlugged': {
      if (state.phase !== 'step' || !state.plan) return state;
      const plan = notPluggedIn(state.plan, state.devices, state.hub);
      return goOn(state, plan, [...state.history, state.plan]);
    }
  }
}

/** The dialog's port for a device. */
export function portOf(choices: ModelChoices, device: ModelDevice): PortName {
  switch (device.role) {
    case 'left':
      return choices.left;
    case 'right':
      return choices.right;
    case 'motor':
      return choices.motors[device.index]?.port ?? 'F';
    case 'sensor':
      return choices.sensors[device.index] ?? 'F';
  }
}

/** One row of the result list (D6). */
export interface ResultRow {
  readonly device: ModelDevice;
  readonly port: PortName;
  readonly how: How;
  /** The dialog's port before, when this one differs. */
  readonly was: PortName | null;
  /** The type id of what the hub has on `port`; `null` when it has nothing there. */
  readonly hubTypeId: number | null;
  /** A motor where the hub's size differs from the model's (D6: said, amber). */
  readonly otherSize: boolean;
  /** For a device not on the hub: `port` is empty on the hub, so it can be plugged in there. */
  readonly emptyPort: boolean;
}

/**
 * The result list: each device's port and how it was found. A device not on the hub takes a port
 * the hub sees empty, preferring the one it had (D6).
 */
export function resultRows(
  plan: Plan,
  devices: readonly ModelDevice[],
  hub: readonly HubDevice[],
  start: ModelChoices,
): ResultRow[] {
  const typeAt = (port: PortName) => hub.find((device) => device.port === port)?.typeId ?? null;
  const taken = new Set<PortName>(Object.values(plan.found).map((each) => each.port));
  const free = () => PORTS.filter((port) => typeAt(port) === null && !taken.has(port));
  return devices.map((device) => {
    const before = portOf(start, device);
    const found = plan.found[device.tag];
    if (found) {
      const hubTypeId = typeAt(found.port);
      return {
        device,
        port: found.port,
        how: found.how,
        was: found.port === before ? null : before,
        hubTypeId,
        otherSize: device.cls === 'motor' && device.typeId !== null && hubTypeId !== device.typeId,
        emptyPort: false,
      };
    }
    const empty = free();
    const port = empty.includes(before) ? before : (empty[0] ?? before);
    const emptyPort = empty.includes(port);
    taken.add(port);
    return {
      device,
      port,
      how: 'missing',
      was: port === before ? null : before,
      hubTypeId: null,
      otherSize: false,
      emptyPort,
    };
  });
}

/** What the hub has that the model does not (D6, "Also plugged in"): extra, or not used. */
export function alsoPluggedIn(plan: Plan, hub: readonly HubDevice[]): HubDevice[] {
  return hub.filter((device) => device.cls === null || plan.extra.includes(device.port));
}

/** Only the devices found so far, for Pick by hand: the rest stay as the dialog has them. */
export function foundRows(rows: readonly ResultRow[]): ResultRow[] {
  return rows.filter((row) => row.how !== 'missing');
}

/** The dialog's choices with these rows' ports (D7); names and the other rows stay. */
export function choicesFromRows(start: ModelChoices, rows: readonly ResultRow[]): ModelChoices {
  let next: ModelChoices = start;
  for (const row of rows) {
    const { device, port } = row;
    if (device.role === 'left') next = { ...next, left: port };
    else if (device.role === 'right') next = { ...next, right: port };
    else if (device.role === 'motor') {
      next = {
        ...next,
        motors: next.motors.map((motor, k) => (k === device.index ? { ...motor, port } : motor)),
      };
    } else {
      next = {
        ...next,
        sensors: next.sensors.map((each, k) => (k === device.index ? port : each)),
      };
    }
  }
  return next;
}

/**
 * When both drive motors are another size than the model's, and the same SPIKE size on the hub:
 * that motor type, for the one button "Use … motors for the speeds" (D6); never by itself.
 */
export function driveSizeOnHub(rows: readonly ResultRow[]): MotorType | null {
  const wheels = rows.filter((row) => row.device.role === 'left' || row.device.role === 'right');
  if (wheels.length !== 2 || !wheels.every((row) => row.otherSize)) return null;
  const [left, right] = wheels as [ResultRow, ResultRow];
  if (left.hubTypeId !== right.hubTypeId) return null;
  return motorTypeOf(left.hubTypeId);
}
