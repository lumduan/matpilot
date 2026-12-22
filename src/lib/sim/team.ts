/**
 * Two or more robots on one mat, each running its own program (ADR 0026, step 16a).
 *
 * Each robot's program runs in its own MicroPython, as each robot has its own hub. A program in a
 * team must hand its work to `run_task` (Pybricks' multitasking, ADR 0025): there `run_task`
 * hands the task over (./pybricks.ts, `_tasks.handover`), and this runner runs every robot's task
 * one round at a time, then moves every robot's clock on by the same round. So the robots share
 * one clock, the run is the same every time, and no robot waits for another to finish.
 *
 * - The other robots are solid: they stop a robot as the mat's fixed objects do, and its distance
 *   and touch sensors see them (their outlines, where they are at the round's start).
 * - The robots share one physics world (step 16b, ../physics/world.ts `PhysicsWorld.shared`) when
 *   the mat has objects to push or a robot has moving parts: every parcel is there once, so one
 *   robot can push or carry what another let go of. Each robot's simulation says where it is, and
 *   the world moves on once a round for all of them, so each sees the objects as the last round
 *   left them. Every robot's frames carry every object's pose: the same objects, in the same
 *   order.
 * - The robots share a radio, as Pybricks' BLERadio: a hub broadcasting sends its data every
 *   30 ms (FW lib/pbio/drv/bluetooth/bluetooth_btstack.c at v4.1.3,
 *   [#L1240-L1241](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/bluetooth_btstack.c#L1240-L1241)),
 *   so here a robot observes new data one interval after it was broadcast. A hub that hears
 *   nothing on a channel for 1 s reads None (FW pybricks/messaging/pb_type_ble_radio.c,
 *   [#L40](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L40),
 *   [#L422-L426](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L422-L426)).
 *   A real hub scans 35 ms of every 70 ms (#L1260-L1263 of the same bluetooth file) and can miss
 *   a packet, so the real delay varies; this uses the shortest, every time (ADR 0026, D5).
 *
 * Two things make it fast, without changing the run:
 * - Within a round, what one robot does cannot change what another sees until the next round (the
 *   other robots' outlines are updated between rounds, and a message takes 30 ms), so the order
 *   the robots take their turns in a round does not change the run. The runner takes them in turn
 *   A, B, then B, A, which halves the switches between their interpreters.
 * - Each time a task gives the others a turn, it says what it waits for: a time, a move to end, a
 *   stall, or the next round (./pybricks.ts, `wake_on`). A robot takes its turn only in a round
 *   where that may have happened, or after a turn that did more than read (./runner.ts, `ready`);
 *   any other turn would only find it is still waiting. `everyRound` turns this off, for the test
 *   that shows it changes nothing.
 */
import { contactWith, type Footprint } from '../physics/footprint';
import { PhysicsWorld, movable } from '../physics/world';
import type { SimRobot } from './engine';
import {
  physicsRobotOf,
  startProgram,
  type LoadMicroPython,
  type ProgramRun,
  type RunOptions,
  type SimInput,
  type SimResult,
} from './runner';

/** One round, ms: the engine's step, and run_task's round (./pybricks.ts, ROUND_MS). */
export const ROUND_MS = 5;
/** A broadcast reaches the other hubs after one advertising interval, ms. */
export const RADIO_DELAY_MS = 30;
/** Nothing heard on a channel for this long: observe() reads None, ms. */
export const RADIO_TIMEOUT_MS = 1000;
/** Two robots closer than this are still touching: pressed together, they part by less, mm. */
export const TOUCH_APART_MM = 5;
/** The most messages a run keeps for its review (a program may change its message every round). */
export const MAX_MESSAGES = 1000;

const DEFAULT_OUTLINE = { minX: -60, maxX: 60, minY: -50, maxY: 50 };

/** A message one robot broadcast: new data on its channel, for the run's review. */
export interface TeamMessage {
  /** The robot that broadcast it. */
  readonly from: string;
  readonly channel: number;
  /** When it was broadcast, ms. */
  readonly at: number;
  /** The data as Python shows it (`'go'`, `3`, `(True, 'red')`); `null`: broadcasting stopped. */
  readonly text: string | null;
  /** Each robot that observed it, the first time it did. */
  readonly heard: readonly { readonly by: string; readonly at: number }[];
}

/** A message as the radio logs it: who has heard it grows as the run goes on. */
type LoggedMessage = Omit<TeamMessage, 'heard'> & { heard: { by: string; at: number }[] };

/** One broadcast: its data, encoded as Pybricks encodes it (./pybricks.ts, MESSAGING), in hex. */
interface Broadcast {
  readonly data: string | null;
  readonly since: number;
  /** The message it carries (the same data again is the same message); `null`: not logged. */
  readonly message: LoggedMessage | null;
}

/**
 * The radio the robots share: what each channel has carried, and from when; and a log of the
 * messages, who sent each and who heard it.
 */
export class TeamRadio {
  /** Each channel's broadcasts, oldest first; `null` data: broadcasting stopped. */
  private readonly channels = new Map<number, Broadcast[]>();
  /** Every message, in the order sent. */
  readonly messages: LoggedMessage[] = [];

  broadcast(channel: number, data: string | null, now: number, from = ''): void {
    const list = this.channels.get(channel) ?? [];
    const previous = list.at(-1);
    // The same data again is the same message: a hub keeps broadcasting what it last set.
    let message = previous && previous.data === data ? previous.message : null;
    if (!message && (!previous || previous.data !== data) && this.messages.length < MAX_MESSAGES) {
      const logged: LoggedMessage = {
        from,
        channel,
        at: now,
        text: data === null ? null : describeRadioData(data),
        heard: [],
      };
      this.messages.push(logged);
      message = logged;
    }
    list.push({ data, since: now, message });
    // The newest few are enough: older ones can no longer be the newest to arrive.
    if (list.length > 8) list.shift();
    this.channels.set(channel, list);
  }

  observe(channel: number, now: number, by = ''): string | null {
    const list = this.channels.get(channel) ?? [];
    // The newest broadcast that has arrived.
    let i = list.length - 1;
    while (i >= 0 && list[i]!.since + RADIO_DELAY_MS > now) i -= 1;
    if (i < 0) return null;
    const arrived = list[i]!;
    if (arrived.data !== null) return this.heard(arrived, now, by);
    // Stopped: the data heard last counts until nothing has come for the timeout.
    const last = i > 0 ? list[i - 1]! : null;
    return last?.data && now - (arrived.since + RADIO_DELAY_MS) <= RADIO_TIMEOUT_MS
      ? this.heard(last, now, by)
      : null;
  }

  /** Notes that `by` heard this broadcast's message (the first time only); gives its data. */
  private heard(broadcast: Broadcast, now: number, by: string): string | null {
    const heard = broadcast.message?.heard;
    if (heard && !heard.some((each) => each.by === by)) heard.push({ by, at: now });
    return broadcast.data;
  }
}

/**
 * The data of a broadcast as Python would show it: one value (`'go'`), or several in a tuple. The
 * encoding is Pybricks' (./pybricks.ts, MESSAGING, ported from pb_type_ble_radio.c): each value a
 * byte with its type in the top 3 bits and its size in the low 5, then its bytes; a first byte of
 * type 0 marks a single value.
 */
export function describeRadioData(hex: string): string {
  const bytes = new Uint8Array((hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16)));
  const view = new DataView(bytes.buffer);
  const values: string[] = [];
  let i = 0;
  let single = false;
  if (bytes.length > 0 && bytes[0]! >> 5 === 0) {
    single = true;
    i = 1;
  }
  while (i < bytes.length) {
    const kind = bytes[i]! >> 5;
    const size = bytes[i]! & 0x1f;
    i += 1;
    if (kind === 1) values.push('True');
    else if (kind === 2) values.push('False');
    else if (kind === 3 && size === 1) values.push(String(view.getInt8(i)));
    else if (kind === 3 && size === 2) values.push(String(view.getInt16(i, true)));
    else if (kind === 3 && size === 4) values.push(String(view.getInt32(i, true)));
    else if (kind === 4) {
      // A 32-bit float, shown as short as it reads back: 1.5, not 1.5000000.
      const value = Number(view.getFloat32(i, true).toPrecision(7));
      values.push(Number.isInteger(value) ? `${value}.0` : String(value));
    } else if (kind === 5) {
      const text = new TextDecoder().decode(bytes.slice(i, i + size));
      values.push(`'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
    } else if (kind === 6) {
      const raw = [...bytes.slice(i, i + size)];
      values.push(
        `b'${raw.map((b) => (b >= 32 && b < 127 && b !== 39 && b !== 92 ? String.fromCharCode(b) : `\\x${b.toString(16).padStart(2, '0')}`)).join('')}'`,
      );
    } else values.push('?');
    i += kind === 1 || kind === 2 ? 0 : size;
  }
  if (single) return values[0] ?? 'None';
  return values.length === 1 ? `(${values[0]},)` : `(${values.join(', ')})`;
}

/**
 * MicroPython's WebAssembly port keeps the interpreter its JavaScript side talks to
 * (`globalThis.Module`), and its table of the JavaScript objects Python holds, on `globalThis`;
 * each new interpreter replaces them (micropython.mjs 1.29.0-6, `loadMicroPython` and
 * `proxy_js_init`). So with one interpreter per robot, each one's are put back while it runs.
 * They are set once, as the interpreter loads, and changed in place after that, except the
 * table's next free index, a number: only that is kept as a robot stops.
 */
const PROXY_OBJECTS = [
  'Module',
  'proxy_js_ref',
  'proxy_js_ref_map',
  'proxy_js_map',
  'proxy_js_existing',
  'pyProxyFinalizationRegistry',
] as const;
const PROXY_NEXT = 'proxy_js_ref_next';
type Interpreter = { objects: Record<string, unknown>; next: unknown };
const globals = globalThis as unknown as Record<string, unknown>;
const interpreterNow = (): Interpreter => ({
  objects: Object.fromEntries(PROXY_OBJECTS.map((name) => [name, globals[name]])),
  next: globals[PROXY_NEXT],
});

/** A robot's outline where it is now, MAT frame. */
export function robotFootprint(
  robot: SimRobot,
  pose: { xMm: number; yMm: number; headingDeg: number },
): Footprint {
  const o = robot.outline ?? DEFAULT_OUTLINE;
  const cx = (o.minX + o.maxX) / 2;
  const cy = (o.minY + o.maxY) / 2;
  const a = (pose.headingDeg * Math.PI) / 180;
  return {
    cx: pose.xMm + cx * Math.cos(a) - cy * Math.sin(a),
    cy: pose.yMm + cx * Math.sin(a) + cy * Math.cos(a),
    halfL: (o.maxX - o.minX) / 2,
    halfW: (o.maxY - o.minY) / 2,
    turnDeg: pose.headingDeg,
    round: false,
  };
}

export interface TeamMember {
  /** The robot's name, as the others' contacts and the messages say it: "robot A". */
  readonly name: string;
  readonly input: SimInput;
}

/** One robot's part of a team's run. */
export interface TeamRobotResult {
  readonly name: string;
  /** Its run, as `runProgram` gives one robot's: frames, events, how it ended. */
  readonly result: SimResult;
  /** When its program ended, ms; `null`: it was still running at the end. */
  readonly endedAt: number | null;
  /**
   * Its program was still running at the end, listening for a message (it observed the radio in
   * the run's last second) and standing still: from when it stood still, ms (0: the whole run).
   * `null` otherwise. For the review: "robot A waited for a message the whole run".
   */
  readonly waitingSince: number | null;
}

export interface TeamResult {
  readonly robots: readonly TeamRobotResult[];
  /** Virtual time when the run ended, ms. */
  readonly timeMs: number;
  /** Each time two robots touched (met as solids), in time order; pressed together, once. */
  readonly touches: readonly { readonly at: number; readonly robots: readonly [string, string] }[];
  /** The messages the robots broadcast, in the order sent, with who heard each and when. */
  readonly messages: readonly TeamMessage[];
}

/** The goal "the robots never touch" (ADR 0026, D6): passed, or the first touch. */
export function neverTouch(result: TeamResult): {
  readonly passed: boolean;
  readonly first: TeamResult['touches'][number] | null;
} {
  const first = result.touches[0] ?? null;
  return { passed: first === null, first };
}

/**
 * When two robots began to touch. Each robot's run notes each time it meets the other (the
 * engine's contacts); pressed together, they touch and part again every few steps, so a touch
 * is a new one only if, since the last, the frames show them more than TOUCH_APART_MM apart.
 */
function touchesBetween(
  a: TeamMember,
  aResult: SimResult,
  b: TeamMember,
  bResult: SimResult,
): number[] {
  const met = (result: SimResult, other: string) =>
    (result.physics?.contacts ?? [])
      .filter((contact) => contact.kind === 'touch' && contact.what === other)
      .map((contact) => contact.t);
  const events = [...new Set([...met(aResult, b.name), ...met(bResult, a.name)])].sort(
    (x, y) => x - y,
  );
  if (events.length === 0) return [];
  const o = a.input.robot.outline ?? DEFAULT_OUTLINE;
  const near = TOUCH_APART_MM;
  const bAt = new Map(bResult.frames.map((frame) => [frame.t, frame.pose]));
  /** The times of the frames where the two were apart. */
  const apart = aResult.frames
    .filter((frame) => {
      const other = bAt.get(frame.t);
      if (!other) return false;
      const box = {
        x: frame.pose.xMm,
        y: frame.pose.yMm,
        headingDeg: frame.pose.headingDeg,
        minX: o.minX - near,
        maxX: o.maxX + near,
        minY: o.minY - near,
        maxY: o.maxY + near,
      };
      return contactWith(box, robotFootprint(b.input.robot, other)) === null;
    })
    .map((frame) => frame.t);
  const starts = [events[0]!];
  for (let k = 1; k < events.length; k++) {
    const [from, to] = [events[k - 1]!, events[k]!];
    if (apart.some((at) => at > from && at < to)) starts.push(to);
  }
  return starts;
}

/** Moved more than this between frames counts as moving, mm or degrees. */
const STILL = 0.5;

/** When the robot last moved, ms (0 if never). */
function stillSince(result: SimResult): number {
  const frames = result.frames;
  const end = frames.at(-1)?.pose;
  if (!end) return 0;
  for (let i = frames.length - 2; i >= 0; i--) {
    const pose = frames[i]!.pose;
    if (
      Math.abs(pose.xMm - end.xMm) > STILL ||
      Math.abs(pose.yMm - end.yMm) > STILL ||
      Math.abs(pose.headingDeg - end.headingDeg) > STILL
    ) {
      return frames[i + 1]!.t;
    }
  }
  return 0;
}

/**
 * One physics world for every robot of a team (16b), when the mat has objects the robots can push
 * or a robot has moving parts; `null` when there is nothing for it to do. The robots share one mat,
 * so they must be given the same objects.
 */
async function sharedWorld(
  members: readonly TeamMember[],
  options: RunOptions,
): Promise<PhysicsWorld | null> {
  const first = members[0]?.input;
  if (!first) return null;
  const ids = (input: SimInput) =>
    (input.physics?.solids ?? []).map((solid) => solid.id).join('\n');
  if (members.some((member) => ids(member.input) !== ids(first))) {
    throw new Error('The robots of a team share one mat: give every robot the same objects.');
  }
  const solids = first.physics?.solids ?? [];
  const needed =
    solids.some(movable) ||
    members.some((member) => (member.input.physics?.moving ?? []).length > 0);
  if (!needed) return null;
  if (!options.loadRapier) throw new Error('The physics engine is not loaded.');
  return PhysicsWorld.shared(
    await options.loadRapier(),
    solids,
    { widthMm: first.mat.widthMm, heightMm: first.mat.heightMm, walls: first.mat.walls ?? true },
    members.map((member) => ({ robot: physicsRobotOf(member.input), start: member.input.start })),
  );
}

export interface TeamOptions extends RunOptions {
  /** Every robot takes its turn every round, waiting or not (for the tests). */
  readonly everyRound?: boolean;
}

export async function runTeam(
  load: LoadMicroPython,
  members: readonly TeamMember[],
  options: TeamOptions = {},
): Promise<TeamResult> {
  const world = await sharedWorld(members, options);
  try {
    return await runWith(load, members, options, world);
  } finally {
    world?.free();
  }
}

async function runWith(
  load: LoadMicroPython,
  members: readonly TeamMember[],
  options: TeamOptions,
  world: PhysicsWorld | null,
): Promise<TeamResult> {
  const radio = new TeamRadio();
  const runs: ProgramRun[] = [];
  const interpreters: Interpreter[] = [];
  /** When each robot last observed the radio, ms. */
  const lastObserved: (number | null)[] = members.map(() => null);
  /** Each robot's outline where it was at the round's start, for the others. */
  const outlines: { name: string; footprint: Footprint }[] = [];
  const updateOutlines = () => {
    for (const [i, run] of runs.entries()) {
      outlines[i] = {
        name: members[i]!.name,
        footprint: robotFootprint(members[i]!.input.robot, run.sim.currentPose),
      };
    }
  };
  let active = -1;
  /** Runs `call` in robot i's interpreter. */
  const inRobot = <T>(i: number, call: () => T): T => {
    if (active !== i) {
      if (active >= 0) interpreters[active]!.next = globals[PROXY_NEXT];
      Object.assign(globalThis, interpreters[i]!.objects);
      globals[PROXY_NEXT] = interpreters[i]!.next;
      active = i;
    }
    return call();
  };
  for (const [i, member] of members.entries()) {
    if (active >= 0) interpreters[active]!.next = globals[PROXY_NEXT];
    runs.push(
      await startProgram(load, member.input, {
        ...options,
        team: {
          radio: {
            broadcast: (channel, data, now) => radio.broadcast(channel, data, now, member.name),
            observe: (channel, now) => {
              lastObserved[i] = now;
              return radio.observe(channel, now, member.name);
            },
          },
          others: () => outlines.filter((_, j) => j !== i),
        },
        sharedPhysics: world?.view(i) ?? null,
      }),
    );
    // Loading an interpreter makes its tables the global ones.
    interpreters.push(interpreterNow());
    active = i;
  }
  updateOutlines();
  options.beforeStart?.();
  const endedAt: (number | null)[] = members.map(() => null);
  const running = runs.map((run, i) => inRobot(i, () => run.start()) === 'handed-over');
  runs.forEach((run, i) => {
    if (!running[i]) endedAt[i] = run.sim.time;
  });
  const order = runs.map((_, i) => i);
  const turn = (i: number) => {
    if (!running[i]) return;
    const run = runs[i]!;
    if (!options.everyRound && !run.ready()) return;
    if (inRobot(i, () => run.step())) {
      running[i] = false;
      endedAt[i] = run.sim.time;
      run.stopAll();
    }
  };
  let round = 0;
  while (running.some(Boolean) && !runs.some((run) => run.sim.over)) {
    // A, B, then B, A: the robot that went last goes first next round, in the same interpreter.
    if (round % 2 === 0) for (const i of order) turn(i);
    else for (let k = order.length - 1; k >= 0; k--) turn(order[k]!);
    round += 1;
    // Every robot moves on, the ended ones too (their motors run down; they stay solid).
    updateOutlines();
    if (world) {
      // One shared world (16b): every robot moves and says where it is, the world moves on once
      // for all of them, then each sees what it pushed and what its claw holds, as a robot alone
      // does in one step (../sim/engine.ts, `beginStep`).
      const halves = runs.map((run) => {
        run.refresh();
        return run.sim.beginStep(ROUND_MS);
      });
      world.stepAll(ROUND_MS);
      for (const half of halves) half?.();
    } else {
      for (const run of runs) {
        run.refresh();
        run.sim.wait(ROUND_MS);
      }
    }
  }
  const timeMs = Math.max(...runs.map((run) => run.sim.time));
  const robots = members.map((member, i): TeamRobotResult => {
    const result = runs[i]!.result();
    const listening = lastObserved[i] ?? null;
    return {
      name: member.name,
      result,
      endedAt: endedAt[i]!,
      waitingSince:
        endedAt[i] === null && listening !== null && listening >= timeMs - RADIO_TIMEOUT_MS
          ? stillSince(result)
          : null,
    };
  });
  const touches: { at: number; robots: [string, string] }[] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const pair = [members[i]!.name, members[j]!.name].sort() as [string, string];
      for (const at of touchesBetween(
        members[i]!,
        robots[i]!.result,
        members[j]!,
        robots[j]!.result,
      ))
        touches.push({ at, robots: pair });
    }
  }
  touches.sort((a, b) => a.at - b.at);
  return {
    robots,
    timeMs,
    touches,
    messages: radio.messages.map((message) => ({ ...message, heard: [...message.heard] })),
  };
}
