'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  HubConnection,
  INITIAL_CONNECTION_SNAPSHOT,
  type ConnectionSnapshot,
  type RunError,
} from '@/lib/ble/hub-connection';
import { formatLog } from '@/lib/monitor/log';
import { EMPTY_MONITOR_SNAPSHOT, MonitorStore, type MonitorSnapshot } from '@/lib/monitor/store';
import { DEFAULT_SOURCE_NAME, type CompileError } from '@/lib/pybricks/compiler';
import { MAIN_MODULE_NAME } from '@/lib/pybricks/mpy';
import { compileUpload } from '@/lib/pybricks/upload';
import type { Words } from '@/lib/i18n/words';
import { useLiveDevices, type LiveDevices } from './useLiveDevices';
import { useWords } from './useLocale';
import { useMounted } from './useMounted';

/**
 * The monitor's note when the link drops while a program runs (`hub.note.lostRunning` in the word
 * tables, ADR 0029). The firmware stops a program only on the stop command, the hub's stop button
 * (the centre button on SPIKE Prime), or shutdown; never when Bluetooth drops. Cited at Pybricks
 * v4.1.3:
 * https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/sys/program_stop.c#L73-L88
 * https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L12
 * A program can change or disable its stop button, so the message says "normally".
 */
const LOST_WHILE_RUNNING = 'hub.note.lostRunning';

/** Why a run did not start, in the language of `words`. */
function describeRunError(error: RunError, words: Words): string {
  switch (error.kind) {
    case 'not-connected':
      return words('hub.run.notConnected');
    case 'busy':
      return words('hub.run.busy');
    case 'too-big':
      return words('hub.run.tooBig', { size: error.size, max: error.max });
    case 'write-failed':
      return words('hub.run.writeFailed', { detail: error.detail });
    case 'stopped':
      return words('hub.run.stopped');
  }
}

const getServerConnection = () => INITIAL_CONNECTION_SNAPSHOT;
const getServerMonitor = () => EMPTY_MONITOR_SNAPSHOT;

/** A Python file of a program in several files (ADR 0013); `module` is how the hub imports it. */
export interface SourceFile {
  readonly name: string;
  readonly module: string;
  readonly code: string;
}

/** A compile error, and the file it is in when the program has several. */
export type RunnerCompileError = CompileError & { readonly file: string | null };

export interface HubRunner {
  readonly connection: ConnectionSnapshot;
  readonly monitor: MonitorSnapshot;
  readonly compiling: boolean;
  readonly compileError: RunnerCompileError | null;
  /** Call from a click handler: the browser only opens its device picker on a user gesture. */
  readonly connect: () => void;
  /** Connects with a USB cable (Pybricks v4.1.1 or newer). Call from a click handler. */
  readonly connectUsb: () => void;
  /** This browser can connect with a USB cable (Web Serial); `false` until the page has loaded. */
  readonly usbAvailable: boolean;
  readonly disconnect: () => void;
  /** Compiles the program, sends it to the hub, and starts it. */
  readonly runSource: (source: string) => void;
  /**
   * Compiles every file, sends them to the hub as one program, and starts it. The first file is
   * the one the hub runs (`__main__`).
   */
  readonly runFiles: (files: readonly SourceFile[]) => void;
  readonly stop: () => void;
  readonly sendInput: (text: string) => void;
  readonly clearText: () => void;
  readonly clearPlot: () => void;
  readonly setPlotPaused: (paused: boolean) => void;
  readonly exportText: (withTimes: boolean) => string;
  /** Live device values while the hub is idle; only when asked for (`liveDevices`). */
  readonly live: LiveDevices;
}

/**
 * React binding for running programs on a hub: the connection, the monitor and plotter, and
 * compile-then-run. Shared by the Program and Monitor page and the Blocks page.
 */
export function useHubRunner(options: { liveDevices?: boolean } = {}): HubRunner {
  const [hub] = useState(() => new HubConnection());
  const [store] = useState(() => new MonitorStore());
  const connection = useSyncExternalStore(hub.subscribe, hub.getSnapshot, getServerConnection);
  const monitor = useSyncExternalStore(store.subscribe, store.getSnapshot, getServerMonitor);
  const [compiling, setCompiling] = useState(false);
  const [compileError, setCompileError] = useState<RunnerCompileError | null>(null);
  // Known only in the browser, after the first render (the static page cannot know it).
  const mounted = useMounted();
  const usbAvailable = mounted && hub.canUseUsb();
  // The monitor's notes are written in the language shown when they happen (ADR 0029).
  const words = useWords();
  const wordsRef = useRef(words);
  useEffect(() => {
    wordsRef.current = words;
  }, [words]);

  useEffect(() => {
    const offOutput = hub.onOutput((bytes) => store.pushOutput(bytes));
    let previous = hub.getSnapshot();
    const offState = hub.subscribe((next) => {
      // The live device values reader (useLiveDevices) is not the user's program: no notes.
      const say = wordsRef.current;
      if (!previous.flags.userProgramRunning && next.flags.userProgramRunning) {
        store.note('info', say('hub.note.started'));
      }
      if (
        previous.flags.userProgramRunning &&
        !next.flags.userProgramRunning &&
        next.link.status === 'ready'
      ) {
        store.endOutput();
        store.note('info', say('hub.note.stopped'));
      }
      if (previous.link.status === 'ready' && next.link.status === 'disconnected') {
        store.endOutput();
        if (next.link.reason === 'lost') {
          store.note(
            'error',
            say(next.link.programWasRunning ? LOST_WHILE_RUNNING : 'hub.link.lost'),
          );
        } else {
          store.note('info', say('hub.link.disconnected'));
        }
      }
      previous = next;
    });
    // Leaving the page stops a running program (best effort) and releases the hub.
    const onPageHide = () => hub.dispose();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      offState();
      offOutput();
      hub.dispose();
    };
  }, [hub, store]);

  const runFiles = useCallback(
    (files: readonly SourceFile[]) => {
      void (async () => {
        setCompileError(null);
        setCompiling(true);
        // Compiles and packs every file; refuses the marked copy of Step by step (ADR 0028).
        const outcome = await compileUpload(files);
        setCompiling(false);
        const say = wordsRef.current;
        if (!outcome.ok) {
          const several = files.length > 1;
          setCompileError({ ...outcome.error, file: several ? outcome.file : null });
          // The compiler's own message stays as MicroPython writes it.
          const { message, line } = outcome.error;
          const text = line === null ? message : say('hub.note.nearLine', { message, n: line });
          store.note('error', `${several ? `${outcome.file}: ` : ''}${text}`);
          return;
        }
        const result = await hub.run(outcome.program);
        if (!result.ok) {
          // Stop pressed while the program was sent is no error: the program was not started.
          store.note(
            result.error.kind === 'stopped' ? 'info' : 'error',
            describeRunError(result.error, wordsRef.current),
          );
        }
      })();
    },
    [hub, store],
  );

  const runSource = useCallback(
    (source: string) =>
      runFiles([{ name: DEFAULT_SOURCE_NAME, module: MAIN_MODULE_NAME, code: source }]),
    [runFiles],
  );

  const connect = useCallback(() => {
    void hub.connect();
  }, [hub]);
  const connectUsb = useCallback(() => {
    void hub.connectUsb();
  }, [hub]);
  const disconnect = useCallback(() => {
    void hub.disconnect();
  }, [hub]);
  const stop = useCallback(() => {
    void hub.stop();
  }, [hub]);
  const sendInput = useCallback(
    (text: string) => {
      store.note('in', text);
      void hub.writeStdin(`${text}\n`);
    },
    [hub, store],
  );
  const clearText = useCallback(() => store.clearText(), [store]);
  const clearPlot = useCallback(() => store.clearPlot(), [store]);
  const setPlotPaused = useCallback((paused: boolean) => store.setPlotPaused(paused), [store]);
  const exportText = useCallback(
    (withTimes: boolean) => formatLog(store.getSnapshot().lines, withTimes),
    [store],
  );
  const live = useLiveDevices(hub, connection, compiling, options.liveDevices === true);

  return {
    connection,
    monitor,
    compiling,
    compileError,
    connect,
    connectUsb,
    usbAvailable,
    disconnect,
    runSource,
    runFiles,
    stop,
    sendInput,
    clearText,
    clearPlot,
    setPlotPaused,
    exportText,
    live,
  };
}
