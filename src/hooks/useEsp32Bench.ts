'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Bench,
  benchReport,
  browserSerial,
  INITIAL_BENCH_STATE,
  type BenchState,
  type LightAction,
  type ReadKind,
} from '@/lib/boards';
import { collectTestEnvironment, copyText, describeBrowser, describeOs } from '@/lib/hwtest';

const getServerState = (): BenchState => INITIAL_BENCH_STATE;
const never = () => () => undefined;

export interface Esp32BenchControls {
  readonly state: BenchState;
  /** Whether this browser has Web Serial; null until the page has looked. */
  readonly supported: boolean | null;
  readonly report: string;
  /** Call from a click: the browser opens its list of ports only then. `every` shows all ports. */
  readonly connect: (every: boolean) => void;
  readonly disconnect: () => void;
  readonly restart: () => void;
  /** The first thing to run: the board counts, on the screen. */
  readonly count: () => void;
  readonly light: (action: LightAction, pin: number, colour: boolean) => void;
  readonly read: (pin: number, kind: ReadKind) => void;
  readonly runProgram: (source: string) => void;
  readonly stop: () => void;
  /** Resolves false when the browser would not copy. */
  readonly copyReport: () => Promise<boolean>;
}

/** React binding of the ESP32 bench (src/lib/boards/bench.ts), for the page /lab/esp32. */
export function useEsp32Bench(): Esp32BenchControls {
  const [bench] = useState(() => new Bench());
  const state = useSyncExternalStore(bench.subscribe, bench.getState, getServerState);
  const supported = useSyncExternalStore(
    never,
    () => browserSerial() !== null,
    () => null,
  );
  const [browser, setBrowser] = useState('not known');

  useEffect(() => {
    // Closing the tab, a reload or another site: stop what runs and let the board go.
    const leave = () => bench.leave();
    window.addEventListener('pagehide', leave);
    let active = true;
    void collectTestEnvironment().then((found) => {
      if (active) setBrowser(`${describeBrowser(found, true)} on ${describeOs(found)}`);
    });
    return () => {
      active = false;
      window.removeEventListener('pagehide', leave);
      // Another page of the site.
      bench.leave();
    };
  }, [bench]);

  const report = useMemo(
    () => benchReport(state, bench.events, { browser, date: new Date() }),
    [bench, browser, state],
  );

  const connect = useCallback(
    (every: boolean) => {
      const serial = browserSerial();
      if (serial) void bench.connect(serial, every);
    },
    [bench],
  );

  return {
    state,
    supported,
    report,
    connect,
    disconnect: useCallback(() => void bench.disconnect(), [bench]),
    restart: useCallback(() => void bench.restart(), [bench]),
    count: useCallback(() => void bench.count(), [bench]),
    light: useCallback(
      (action: LightAction, pin: number, colour: boolean) => void bench.light(action, pin, colour),
      [bench],
    ),
    read: useCallback((pin: number, kind: ReadKind) => void bench.read(pin, kind), [bench]),
    runProgram: useCallback((source: string) => void bench.runProgram(source), [bench]),
    stop: useCallback(() => void bench.stop(), [bench]),
    copyReport: useCallback(() => copyText(report), [report]),
  };
}
