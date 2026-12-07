/**
 * Two or more robots on one mat, each running its own program (research for ADR 0026).
 *
 * Each robot's program runs in its own MicroPython, as each robot has its own hub. A program in a
 * team must hand its work to `run_task` (Pybricks' multitasking, ADR 0025): there `run_task`
 * hands the task over (./pybricks.ts, `_tasks.handover`), and this runner runs every robot's task
 * one round at a time, then moves every robot's clock on by the same round. So the robots share
 * one clock, the run is the same every time, and no robot waits for another to finish.
 *
 * - The other robots are solid: they stop a robot as the mat's fixed objects do, and its distance
 *   and touch sensors see them (their outlines, where they are at the round's start).
 * - The robots share a radio, as Pybricks' BLERadio: a hub broadcasting sends its data every
 *   30 ms (FW lib/pbio/drv/bluetooth/bluetooth_btstack.c at v4.1.3,
 *   [#L1240-L1241](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/drv/bluetooth/bluetooth_btstack.c#L1240-L1241)),
 *   so here a robot observes new data one interval after it was broadcast. A hub that hears
 *   nothing on a channel for 1 s reads None (FW pybricks/messaging/pb_type_ble_radio.c,
 *   [#L40](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L40),
 *   [#L422-L426](https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/pybricks/messaging/pb_type_ble_radio.c#L422-L426)).
 *   A real hub scans 35 ms of every 70 ms (#L1260-L1263 of the same bluetooth file) and can miss
 *   a packet, so the real delay varies; this uses the shortest, every time.
 */
import type { Footprint } from '../physics/footprint';
import type { SimRobot } from './engine';
import {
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

const DEFAULT_OUTLINE = { minX: -60, maxX: 60, minY: -50, maxY: 50 };

/** The radio the robots share: what each channel has carried, and from when. */
export class TeamRadio {
  /** Each channel's broadcasts, oldest first; `null` data: broadcasting stopped. */
  private readonly channels = new Map<number, { data: string | null; since: number }[]>();

  broadcast(channel: number, data: string | null, now: number): void {
    const list = this.channels.get(channel) ?? [];
    list.push({ data, since: now });
    // The newest few are enough: older ones can no longer be the newest to arrive.
    if (list.length > 8) list.shift();
    this.channels.set(channel, list);
  }

  observe(channel: number, now: number): string | null {
    const list = this.channels.get(channel) ?? [];
    // The newest broadcast that has arrived.
    let i = list.length - 1;
    while (i >= 0 && list[i]!.since + RADIO_DELAY_MS > now) i -= 1;
    if (i < 0) return null;
    const arrived = list[i]!;
    if (arrived.data !== null) return arrived.data;
    // Stopped: the data heard last counts until nothing has come for the timeout.
    const last = i > 0 ? list[i - 1]!.data : null;
    return last !== null && now - (arrived.since + RADIO_DELAY_MS) <= RADIO_TIMEOUT_MS
      ? last
      : null;
  }
}

/**
 * MicroPython's WebAssembly port keeps the interpreter its JavaScript side talks to
 * (`globalThis.Module`), and its table of the JavaScript objects Python holds, on `globalThis`;
 * each new interpreter replaces them (micropython.mjs, `loadMicroPython` and `proxy_js_init`). So
 * with one interpreter per robot, each one's are put back while it runs, and kept when it stops.
 */
const PROXY_GLOBALS = [
  'Module',
  'proxy_js_ref',
  'proxy_js_ref_next',
  'proxy_js_ref_map',
  'proxy_js_map',
  'proxy_js_existing',
  'pyProxyFinalizationRegistry',
] as const;
type ProxyTables = Record<(typeof PROXY_GLOBALS)[number], unknown>;
const tablesNow = (): ProxyTables => {
  const g = globalThis as unknown as ProxyTables;
  return Object.fromEntries(PROXY_GLOBALS.map((name) => [name, g[name]])) as ProxyTables;
};
const putBack = (tables: ProxyTables) => Object.assign(globalThis, tables);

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
  readonly name: string;
  readonly input: SimInput;
}

export interface TeamResult {
  readonly robots: readonly {
    readonly name: string;
    readonly result: SimResult;
    /** When its program ended, ms; `null`: it was still running at the end. */
    readonly endedAt: number | null;
  }[];
  /** Virtual time when the run ended, ms. */
  readonly timeMs: number;
}

export async function runTeam(
  load: LoadMicroPython,
  members: readonly TeamMember[],
  options: RunOptions = {},
): Promise<TeamResult> {
  const radio = new TeamRadio();
  const runs: ProgramRun[] = [];
  const tables: ProxyTables[] = [];
  /** Runs `call` in robot i's interpreter. */
  const inRobot = <T>(i: number, call: () => T): T => {
    putBack(tables[i]!);
    try {
      return call();
    } finally {
      tables[i] = tablesNow();
    }
  };
  for (const [i, member] of members.entries()) {
    runs.push(
      await startProgram(load, member.input, {
        ...options,
        team: {
          radio,
          others: () =>
            runs
              .map((run, j) => ({ run, j }))
              .filter(({ j }) => j !== i)
              .map(({ run, j }) => ({
                name: members[j]!.name,
                footprint: robotFootprint(members[j]!.input.robot, run.sim.currentPose),
              })),
        },
      }),
    );
    tables.push(tablesNow());
  }
  const endedAt: (number | null)[] = members.map(() => null);
  const running = runs.map((run, i) => inRobot(i, () => run.start()) === 'handed-over');
  runs.forEach((run, i) => {
    if (!running[i]) endedAt[i] = run.sim.time;
  });
  while (running.some(Boolean) && !runs.some((run) => run.sim.over)) {
    for (const [i, run] of runs.entries()) {
      if (!running[i]) continue;
      if (inRobot(i, () => run.step())) {
        running[i] = false;
        endedAt[i] = run.sim.time;
        run.stopAll();
      }
    }
    // Every robot moves on, the ended ones too (their motors run down; they stay solid).
    for (const run of runs) {
      run.refresh();
      run.sim.wait(ROUND_MS);
    }
  }
  return {
    robots: members.map((member, i) => ({
      name: member.name,
      result: runs[i]!.result(),
      endedAt: endedAt[i]!,
    })),
    timeMs: Math.max(...runs.map((run) => run.sim.time)),
  };
}
