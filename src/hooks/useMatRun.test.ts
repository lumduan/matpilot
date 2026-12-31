// @vitest-environment jsdom
/**
 * Stopping a run on the mat (ADR 0016, amendment of 2026-12-23): the hook on a page of its own,
 * with a simulation that answers when the test says, and ends when it is told to, as the real one
 * does (src/lib/sim/run.ts).
 */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mat } from '@/lib/mats/mat';
import { newRobot } from '@/lib/robots/profile';
import type { SimInput, SimResult } from '@/lib/sim/runner';
import { HANDOFF_KEY } from '@/lib/sim/handoff';
import { useMatRun, type MatRun } from './useMatRun';
import { RUN_AGAIN_AFTER_MS } from './useRunWait';

/** The runs asked for, in order, each to answer or fail by the test. */
const sim = vi.hoisted(() => ({
  runs: [] as {
    readonly signal: AbortSignal | undefined;
    readonly answer: (result: unknown) => void;
    readonly fail: (error: Error) => void;
  }[],
}));

vi.mock('@/lib/sim/run', async (original) => {
  const { SimStopped, whyNoRun } = await original<typeof import('@/lib/sim/run')>();
  return {
    SimStopped,
    whyNoRun,
    runOnMat: (_input: SimInput, _timeoutMs?: number, signal?: AbortSignal) =>
      new Promise((resolve, reject) => {
        if (signal?.aborted) {
          reject(new SimStopped());
          return;
        }
        signal?.addEventListener('abort', () => reject(new SimStopped()), { once: true });
        sim.runs.push({ signal, answer: resolve, fail: reject });
      }),
  };
});
vi.mock('@/lib/sound/player', () => ({ playEffect: vi.fn() }));

const MAT: Mat = {
  id: 'mat-1',
  name: 'A mat',
  widthMm: 1000,
  heightMm: 800,
  source: { kind: 'image', fileName: 'mat.png', page: 1, pageCount: 1, sizeFrom: 'typed' },
  rulesId: null,
  areas: [],
  placement: null,
  lines: [],
  lineId: null,
  walls: true,
};
const ROBOT = newRobot('Robot 1');
const PLACEMENT = { robotId: ROBOT.id, xMm: 200, yMm: 200, headingDeg: 0 };

const RESULT: SimResult = {
  frames: [
    { t: 0, pose: { xMm: 200, yMm: 200, headingDeg: 0 } },
    { t: 500, pose: { xMm: 300, yMm: 200, headingDeg: 0 } },
  ],
  events: [],
  end: { reason: 'finished' },
  timeMs: 500,
  sensorsMissing: [],
  wallContacts: [],
  physics: null,
  programDrive: null,
};

let run: MatRun;
let root: Root;

function Page() {
  // The test reads the hook as the page's panels do.
  // eslint-disable-next-line react-hooks/globals
  run = useMatRun(MAT, ROBOT, PLACEMENT, null, null);
  return null;
}

/** Presses Run: the promise is the hook's own, and the press is over before it settles. */
const press = () => act(async () => void run.run());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  sim.runs.length = 0;
  window.localStorage.setItem(
    HANDOFF_KEY,
    JSON.stringify({
      name: 'My program',
      files: [{ name: 'main.py', code: 'pass' }],
      problems: 0,
      robotId: ROBOT.id,
    }),
  );
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(createElement(Page)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  window.localStorage.clear();
  vi.useRealTimers();
});

describe('Stop, for a run on the mat', () => {
  it('ends the run at once and says so, and gives Run back after a moment', async () => {
    expect(run.blocked).toBeNull();
    await press();
    expect(run.state.kind).toBe('running');
    expect(sim.runs).toHaveLength(1);

    await act(async () => run.stop());
    expect(sim.runs[0]!.signal!.aborted).toBe(true);
    expect(run.state.kind).toBe('stopped');
    expect(run.settling).toBe(true);
    await act(async () => vi.advanceTimersByTime(RUN_AGAIN_AFTER_MS - 1));
    expect(run.settling).toBe(true);
    await act(async () => vi.advanceTimersByTime(1));
    expect(run.settling).toBe(false);

    // And Run runs again.
    await press();
    expect(run.state.kind).toBe('running');
    await act(async () => sim.runs[1]!.answer(RESULT));
    expect(run.state.kind).toBe('done');
  });

  it('does nothing when no run is being worked out', async () => {
    await act(async () => run.stop());
    expect(run.state.kind).toBe('idle');
    expect(run.settling).toBe(false);

    await press();
    await act(async () => sim.runs[0]!.answer(RESULT));
    await act(async () => run.stop());
    expect(run.state.kind).toBe('done');
  });

  it('makes Run wait after a run is worked out too, and after one that failed', async () => {
    await press();
    await act(async () => sim.runs[0]!.answer(RESULT));
    expect(run.state.kind).toBe('done');
    expect(run.settling).toBe(true);
    await act(async () => vi.advanceTimersByTime(RUN_AGAIN_AFTER_MS));
    expect(run.settling).toBe(false);

    await press();
    await act(async () => sim.runs[1]!.fail(new Error('No engine.')));
    expect(run.state).toEqual({ kind: 'error', said: 'No engine.' });
    expect(run.settling).toBe(true);
  });

  it('never shows the result of a run that was stopped or replaced', async () => {
    await press();
    await press();
    expect(sim.runs[0]!.signal!.aborted).toBe(true);
    // The first run's end neither shows nor makes the second wait.
    expect(run.state.kind).toBe('running');
    expect(run.settling).toBe(false);
    await act(async () => run.stop());
    await act(async () => sim.runs[1]!.answer(RESULT));
    expect(run.state.kind).toBe('stopped');
  });

  it('ends the run when the page is left, or put back to the start', async () => {
    await press();
    await act(async () => run.reset());
    expect(sim.runs[0]!.signal!.aborted).toBe(true);
    expect(run.state.kind).toBe('idle');

    await press();
    await act(async () => root.render(null));
    expect(sim.runs[1]!.signal!.aborted).toBe(true);
  });
});
