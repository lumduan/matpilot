/**
 * The page's half of Debug on the real hub (ADR 0036): where the debug copy is, which block it is
 * at, the values it reported, and the commands the page sends it. It reads the copy's `@stp` lines
 * (./lines.ts), which the Monitor hands it (../monitor/store.ts), and sends its commands through
 * `send`, which the page wires to `HubConnection.writeStdin` (../ble/hub-connection.ts, the only
 * module that writes to the hub, one write at a time: ADR 0007). Stop is not a command here: it is
 * the hub's STOP, sent by the page's Stop button as for any program.
 *
 * The commands (one letter of stdin each; ./hub-module.ts):
 * - `n`: pause before the next block. Answering the copy's `@stp hi`, it makes the program pause
 *   before its first block; while paused, it is Next (run this block, pause before the next);
 *   while the program runs on, it is Pause.
 * - `c`: run on without pausing (Continue).
 *
 * Framework-agnostic; subscribers hear of changes at most once a frame (output can come hundreds
 * of times a second), but a command is sent at once.
 */
import { parseDebugLine, type DebugValue } from './lines';

export type DebugCommand = 'n' | 'c';

export type DebugPhase =
  /** No debug run. */
  | 'off'
  /** The copy is being compiled and sent, or has started and not yet said `@stp hi`. */
  | 'starting'
  /** It runs on without pausing (Continue). */
  | 'running'
  /** It runs the block it was at, and pauses before the next (after Next, or Pause). */
  | 'stepping'
  /** It is paused before `step`'s block. */
  | 'paused'
  | 'ended';

/** Why a debug run ended. */
export type DebugEnd = 'finished' | 'stopped' | 'lost' | 'failed';

export interface DebugSnapshot {
  readonly phase: DebugPhase;
  /** The copy's step count, from the step table. */
  readonly steps: number;
  /** The step the program is at: paused before it, or the last it reached. */
  readonly step: number | null;
  /** The pause stopped a moving robot (the line's `m`). */
  readonly moved: boolean;
  /** Every value reported so far, by name, in the order they first came. */
  readonly values: ReadonlyMap<string, DebugValue>;
  /** The step each value was last reported at: its block's file says whose name it is. */
  readonly reportedAt: ReadonlyMap<string, number>;
  /** The names whose value changed at the last step line (not those seen there first). */
  readonly changed: ReadonlySet<string>;
  /** How many times each step was reached. */
  readonly counts: ReadonlyMap<number, number>;
  /** The copy said `@stp hi`: it is the one this page sent, and it hears the page. */
  readonly heard: boolean;
  readonly end: DebugEnd | null;
}

export const DEBUG_OFF: DebugSnapshot = Object.freeze({
  phase: 'off',
  steps: 0,
  step: null,
  moved: false,
  values: new Map(),
  reportedAt: new Map(),
  changed: new Set(),
  counts: new Map(),
  heard: false,
  end: null,
} satisfies DebugSnapshot);

export type Scheduler = (callback: () => void) => void;

const defaultScheduler: Scheduler = (callback) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => callback());
  else setTimeout(callback, 16);
};

/** The phases in which the copy runs and is listened to. */
const LIVE: ReadonlySet<DebugPhase> = new Set(['starting', 'running', 'stepping', 'paused']);

export class DebugSession {
  readonly #send: (command: DebugCommand) => void;
  readonly #schedule: Scheduler;
  readonly #listeners = new Set<() => void>();
  #snapshot: DebugSnapshot = DEBUG_OFF;
  #scheduled = false;

  constructor(send: (command: DebugCommand) => void, schedule: Scheduler = defaultScheduler) {
    this.#send = send;
    this.#schedule = schedule;
  }

  readonly getSnapshot = (): DebugSnapshot => this.#snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** A debug run of a copy with `steps` steps begins: it is being sent. */
  start(steps: number): void {
    this.#set({ ...DEBUG_OFF, phase: 'starting', steps });
  }

  /** Whether a debug run is under way (its copy sent, or running). */
  get live(): boolean {
    return LIVE.has(this.#snapshot.phase);
  }

  /** A line of the program's stdout that is a debug line (../monitor/store.ts sends only those). */
  push(text: string): void {
    const now = this.#snapshot;
    if (!LIVE.has(now.phase)) return;
    const line = parseDebugLine(text);
    if (!line) return;
    if (line.kind === 'hello') {
      // Another copy (one left on the hub, started from its button) is not answered.
      if (now.phase !== 'starting' || line.steps !== now.steps) return;
      this.#send('n');
      this.#set({ ...now, phase: 'stepping', heard: true });
      return;
    }
    // Steps of the copy's table only. A step before any hello (its line lost) is followed too:
    // the program runs on, as it does when nobody answers it.
    if (line.n < 0 || line.n >= now.steps) return;
    const values = new Map(now.values);
    const reportedAt = new Map(now.reportedAt);
    for (const [name, value] of line.values) {
      values.set(name, value);
      reportedAt.set(name, line.n);
    }
    const counts = new Map(now.counts);
    counts.set(line.n, (counts.get(line.n) ?? 0) + 1);
    const paused = line.state !== 'running';
    this.#set({
      ...now,
      phase: paused ? 'paused' : now.phase === 'stepping' ? 'stepping' : 'running',
      step: line.n,
      moved: line.state === 'paused-moving',
      values,
      reportedAt,
      // A value seen for the first time is new, not changed.
      changed: new Set(line.values.map(([name]) => name).filter((name) => now.values.has(name))),
      counts,
    });
  }

  /** Next while paused (run this block, pause before the next); Pause while it runs on. */
  next(): void {
    const now = this.#snapshot;
    if (now.phase !== 'paused' && now.phase !== 'running') return;
    this.#send('n');
    this.#set({ ...now, phase: 'stepping', moved: false });
  }

  /** Run on without pausing. */
  continue(): void {
    const now = this.#snapshot;
    if (now.phase !== 'paused' && now.phase !== 'stepping') return;
    this.#send('c');
    this.#set({ ...now, phase: 'running', moved: false });
  }

  /** The program ended on the hub, or never started: the last step and values stay to be read. */
  end(reason: DebugEnd): void {
    const now = this.#snapshot;
    if (!LIVE.has(now.phase)) return;
    this.#set({ ...now, phase: 'ended', end: reason });
  }

  /** The bar is closed: nothing more is shown. */
  close(): void {
    if (this.#snapshot.phase !== 'off') this.#set(DEBUG_OFF);
  }

  #set(next: DebugSnapshot): void {
    this.#snapshot = next;
    if (this.#scheduled) return;
    this.#scheduled = true;
    this.#schedule(() => {
      this.#scheduled = false;
      for (const listener of [...this.#listeners]) listener();
    });
  }
}
