import type { ConnectionSnapshot } from './hub-connection';

/**
 * How long nothing starts on the hub after Stop is pressed, or after a program there ends. Run and
 * Stop share one place on the page, so without a wait the second press of a double click on Stop,
 * or a press meant for Stop that comes just after the program ended, starts the robot again.
 *
 * Counted from the end of the program as well as from the press: a hub answers Stop after a
 * moment, and Run comes back only then. Learn's simulation waits in the same way
 * (`RUN_AGAIN_AFTER_MS` in src/hooks/useLearn.ts); a real robot, which can drive off a table,
 * waits a little longer.
 */
export const HUB_RUN_AGAIN_AFTER_MS = 1000;

/** What the guard reads of a hub connection (./hub-connection.ts `HubConnection`). */
export interface RunGuardHub {
  readonly getSnapshot: () => ConnectionSnapshot;
  readonly subscribe: (listener: (snapshot: ConnectionSnapshot) => void) => () => void;
}

/** A program is on the hub or on its way there: the page shows Stop, not Run. */
export function programActive(snapshot: ConnectionSnapshot): boolean {
  return snapshot.flags.userProgramRunning || snapshot.program.phase !== 'idle';
}

/**
 * Says when a program may be started on the hub: not within `HUB_RUN_AGAIN_AFTER_MS` of Stop or of
 * the last program's end. It only answers; whoever starts programs asks it first
 * (src/hooks/useHubRunner.ts), and the page turns Run off while `waiting()`.
 */
export class RunGuard {
  readonly #hub: RunGuardHub;
  readonly #listeners = new Set<() => void>();
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(hub: RunGuardHub) {
    this.#hub = hub;
  }

  /** Nothing may be started just now. */
  readonly waiting = (): boolean => this.#timer !== null;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Follows the hub's programs until the returned function is called. */
  watch(): () => void {
    let active = programActive(this.#hub.getSnapshot());
    const off = this.#hub.subscribe((snapshot) => {
      const next = programActive(snapshot);
      if (active && !next) this.#wait();
      active = next;
    });
    return () => {
      off();
      this.#clear();
    };
  }

  /** Stop was pressed. */
  stopPressed(): void {
    this.#wait();
  }

  #wait(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#clear(), HUB_RUN_AGAIN_AFTER_MS);
    this.#emit();
  }

  #clear(): void {
    if (this.#timer === null) return;
    clearTimeout(this.#timer);
    this.#timer = null;
    this.#emit();
  }

  #emit(): void {
    for (const listener of this.#listeners) listener();
  }
}
