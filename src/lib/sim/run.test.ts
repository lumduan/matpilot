import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimNotLoaded, SimStopped, runOnMat, runTeamOnMat, whyNoRun } from './run';
import type { SimInput, SimResult } from './runner';

/** A worker that never answers (a program stuck in a loop), or answers when told. */
class FakeWorker {
  static made: FakeWorker[] = [];
  terminated = false;
  posted: unknown[] = [];
  private listeners = new Map<string, ((event: unknown) => void)[]>();
  constructor() {
    FakeWorker.made.push(this);
  }
  addEventListener(type: string, listener: (event: unknown) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  answer(data: unknown) {
    for (const listener of this.listeners.get('message') ?? []) listener({ data });
  }
  fail(message: string) {
    for (const listener of this.listeners.get('error') ?? []) listener({ message });
  }
}

const start = { xMm: 10, yMm: 20, headingDeg: 90 };
const input = { start } as unknown as SimInput;

beforeEach(() => {
  FakeWorker.made = [];
  vi.useFakeTimers();
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('location', { href: 'http://127.0.0.1:3000/learn/moves-1' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('running a program on the mat in a worker', () => {
  it('gives the worker’s answer and ends the worker', async () => {
    const run = runOnMat(input);
    const result = { end: { reason: 'finished' } } as SimResult;
    FakeWorker.made[0]!.answer({ ok: true, result });
    await expect(run).resolves.toBe(result);
    expect(FakeWorker.made[0]!.terminated).toBe(true);
    expect(FakeWorker.made[0]!.posted).toEqual([{ input, base: 'http://127.0.0.1:3000/' }]);
  });

  it('says that the simulation did not load, in place of the browser’s words', async () => {
    const told = vi.fn();
    vi.stubGlobal('window', { dispatchEvent: told });
    const noWorker = runOnMat(input);
    FakeWorker.made[0]!.fail("Uncaught NetworkError: Failed to execute 'importScripts'");
    const lost: unknown = await noWorker.catch((error: unknown) => error);
    expect(lost).toBeInstanceOf(SimNotLoaded);
    expect(whyNoRun(lost)).toEqual({ key: 'matrun.notLoaded' });
    // The page may have been open over a release: it finds out (src/lib/renewed.ts).
    expect(told).toHaveBeenCalledTimes(1);

    const noPython = runOnMat(input);
    FakeWorker.made[1]!.answer({ ok: false, message: 'Failed to fetch', loading: true });
    await expect(noPython).rejects.toBeInstanceOf(SimNotLoaded);

    const ran = runOnMat(input);
    FakeWorker.made[2]!.answer({ ok: false, message: 'Out of memory', loading: false });
    expect(whyNoRun(await ran.catch((error: unknown) => error))).toBe('Out of memory');
    expect(told).toHaveBeenCalledTimes(1);
  });

  it('ends a run that keeps the computer busy after its time, the robot at its start', async () => {
    const run = runOnMat(input, 1000);
    await vi.advanceTimersByTimeAsync(999);
    expect(FakeWorker.made[0]!.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const result = await run;
    expect(result.end).toEqual({ reason: 'busy' });
    expect(result.frames).toEqual([{ t: 0, pose: start }]);
    expect(FakeWorker.made[0]!.terminated).toBe(true);
  });

  it('stops at once when the page says Stop (review item U8)', async () => {
    const stop = new AbortController();
    const run = runOnMat(input, 30_000, stop.signal);
    stop.abort();
    await expect(run).rejects.toBeInstanceOf(SimStopped);
    expect(FakeWorker.made[0]!.terminated).toBe(true);
    // The busy timer is gone with it: nothing else happens later.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('starts no worker when already stopped', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(runOnMat(input, 30_000, stop.signal)).rejects.toBeInstanceOf(SimStopped);
    expect(FakeWorker.made).toHaveLength(0);
  });

  it('says a team that kept the computer busy is busy, each robot at its start', async () => {
    const run = runTeamOnMat(
      [
        { name: 'robot A', input },
        { name: 'robot B', input: { ...input, start: { xMm: 5, yMm: 6, headingDeg: 0 } } },
      ],
      2000,
    );
    await vi.advanceTimersByTimeAsync(2000);
    const team = await run;
    expect(team.robots.map((robot) => robot.name)).toEqual(['robot A', 'robot B']);
    expect(team.robots.map((robot) => robot.result.end.reason)).toEqual(['busy', 'busy']);
    expect(team.robots[1]!.result.frames[0]!.pose).toEqual({ xMm: 5, yMm: 6, headingDeg: 0 });
    expect(FakeWorker.made[0]!.terminated).toBe(true);
  });

  it('stops a team’s run at once too', async () => {
    const stop = new AbortController();
    const run = runTeamOnMat([{ name: 'robot A', input }], 60_000, stop.signal);
    stop.abort();
    await expect(run).rejects.toBeInstanceOf(SimStopped);
    expect(FakeWorker.made[0]!.terminated).toBe(true);
  });

  it('says what the worker said when the program could not be run', async () => {
    const run = runOnMat(input);
    FakeWorker.made[0]!.answer({ ok: false, message: 'No main.py' });
    await expect(run).rejects.toThrow('No main.py');
    expect(FakeWorker.made[0]!.terminated).toBe(true);
  });
});
