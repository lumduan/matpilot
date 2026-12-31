/**
 * Runs a program on a mat in a Web Worker (./sim.worker.ts) and gives the timeline (ADR 0016,
 * step 7c). A program that keeps the computer busy without waiting (a loop with nothing in it) is
 * stopped after `timeoutMs` of real time, and its run ends `busy`. The page can stop a run sooner
 * with an `AbortSignal` (a Learn level's Stop, review item U8 of 2026-12-14): the worker is ended
 * at once and the run rejects with `SimStopped`.
 */
import { phrase, type Phrase } from '../i18n/phrase-key';
import { workerFailed } from '../renewed';
import type { SimInput, SimResult } from './runner';
import type { TeamMember, TeamResult } from './team';

/** The run was stopped from the page (its `AbortSignal`), before it was worked out. */
export class SimStopped extends Error {
  constructor() {
    super('The run was stopped.');
    this.name = 'SimStopped';
  }
}

/** The simulation did not load, so nothing ran: no internet at the page's first run, mostly. */
export class SimNotLoaded extends Error {
  constructor(why: string) {
    super(why);
    this.name = 'SimNotLoaded';
  }
}

/** Why there is no run, as the page says it: the browser's own words on a file are no help to a child. */
export function whyNoRun(error: unknown): Phrase | string {
  if (error instanceof SimNotLoaded) return phrase('matrun.notLoaded');
  return error instanceof Error ? error.message : String(error);
}

/** A run that kept the computer busy too long: the robot still at its start, ended `busy`. */
export function busyRun(input: SimInput): SimResult {
  return {
    frames: [{ t: 0, pose: input.start }],
    events: [],
    end: { reason: 'busy' },
    timeMs: 0,
    sensorsMissing: [],
    programDrive: null,
    wallContacts: [],
    physics: null,
  };
}

/** A team's run that kept the computer busy too long: each robot's `busyRun`, nothing else. */
export function busyTeam(members: readonly TeamMember[]): TeamResult {
  return {
    robots: members.map((member) => ({
      name: member.name,
      result: busyRun(member.input),
      endedAt: null,
      waitingSince: null,
    })),
    timeMs: 0,
    touches: [],
    messages: [],
  };
}

/**
 * Posts `message` to a new simulation worker and waits for its answer. The worker is ended when
 * it answers, after `timeoutMs` (the answer is then `onTimeout()`), or when `signal` aborts (the
 * promise then rejects with `SimStopped`), whichever comes first.
 */
function inWorker<T>(
  message: object,
  timeoutMs: number,
  onTimeout: () => T,
  failed: string,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new SimStopped());
      return;
    }
    const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => {
      finish();
      resolve(onTimeout());
    }, timeoutMs);
    /** Ends the worker and stops listening: the run has its answer. */
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      finish();
      reject(new SimStopped());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener(
      'message',
      (event: MessageEvent<{ ok: boolean; result?: T; message?: string; loading?: boolean }>) => {
        finish();
        const { ok, result, message: why = failed, loading } = event.data;
        if (ok && result) resolve(result);
        else reject(loading ? new SimNotLoaded(why) : new Error(why));
      },
    );
    worker.addEventListener('error', (event) => {
      finish();
      // What goes wrong in a run comes as a message, so the worker's own files did not load.
      workerFailed();
      reject(new SimNotLoaded(event.message || failed));
    });
    worker.postMessage({ ...message, base: new URL('/', location.href).href });
  });
}

export function runOnMat(
  input: SimInput,
  timeoutMs = 30_000,
  signal?: AbortSignal,
): Promise<SimResult> {
  return inWorker(
    { input },
    timeoutMs,
    () => busyRun(input),
    'The program could not be run.',
    signal,
  );
}

/**
 * Runs two or more robots on one mat, each with its own program (ADR 0026), in a Web Worker as
 * `runOnMat` does. When it takes longer than `timeoutMs`, every robot's run ends `busy`
 * (`busyTeam`).
 */
export function runTeamOnMat(
  members: readonly TeamMember[],
  timeoutMs = 60_000,
  signal?: AbortSignal,
): Promise<TeamResult> {
  return inWorker(
    { team: members },
    timeoutMs,
    () => busyTeam(members),
    'The programs could not be run.',
    signal,
  );
}
