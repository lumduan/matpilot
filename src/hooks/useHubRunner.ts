'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  HubConnection,
  INITIAL_CONNECTION_SNAPSHOT,
  type ConnectionSnapshot,
  type RunError,
  type UploadResult,
} from '@/lib/ble/hub-connection';
import { RunGuard } from '@/lib/ble/run-guard';
import type { HubDebugCopy } from '@/lib/debug/copy';
import { DEBUG_OFF, DebugSession, type DebugSnapshot } from '@/lib/debug/session';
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
const getServerDebug = () => DEBUG_OFF;
const getServerWaiting = () => false;

/** A Python file of a program in several files (ADR 0013); `module` is how the hub imports it. */
export interface SourceFile {
  readonly name: string;
  readonly module: string;
  readonly code: string;
}

/** A compile error, and the file it is in when the program has several. */
export type RunnerCompileError = CompileError & { readonly file: string | null };

/**
 * A program sent without starting it (upload only): the slot it went to, from 0, or `null` when
 * the hub does not say, and how many slots the hub has (`null` when it does not say). `at` tells
 * two uploads apart.
 */
export interface UploadedProgram {
  readonly slot: number | null;
  readonly slots: number | null;
  readonly at: number;
}

export interface HubRunner {
  readonly connection: ConnectionSnapshot;
  readonly monitor: MonitorSnapshot;
  readonly compiling: boolean;
  readonly compileError: RunnerCompileError | null;
  /**
   * Stop was pressed, or a program on the hub ended, a moment ago (src/lib/ble/run-guard.ts): Run
   * and Debug start nothing yet, so a second press of Stop never starts the robot again. Show
   * their buttons as off meanwhile with `aria-disabled`, and keep their press going to
   * `mayStart()`: each press begins the wait again.
   */
  readonly settling: boolean;
  /**
   * Run or Debug was pressed: whether it may start now. `runSource`, `runFiles` and `debugRun` ask
   * it themselves; a page asks first when the press does something else before them.
   */
  readonly mayStart: () => boolean;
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
  /**
   * Compiles every file and sends them to the hub as one program, without starting it: the hub's
   * centre button starts it (upload only, 2026-12-18).
   */
  readonly uploadFiles: (files: readonly SourceFile[]) => void;
  /**
   * The last program sent without starting it, until a program runs, another is sent, or the
   * hub is disconnected; `null` otherwise.
   */
  readonly uploaded: UploadedProgram | null;
  readonly dismissUploaded: () => void;
  readonly stop: () => void;
  /**
   * Debug on the real hub (ADR 0036): compiles the debug copy, sends it, starts it, and follows it
   * (`debug`). The copy pauses before its first block.
   */
  readonly debugRun: (copy: HubDebugCopy) => void;
  /** Where a debug run is, its block and values (`phase` is `off` when there is none). */
  readonly debug: DebugSnapshot;
  /** Next while paused, Pause while it runs on. */
  readonly debugNext: () => void;
  /** Run on without pausing. */
  readonly debugContinue: () => void;
  /** Puts the debug bar away once the run has ended. */
  readonly debugClose: () => void;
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
  const [guard] = useState(() => new RunGuard(hub));
  const [store] = useState(() => new MonitorStore());
  // The debug copy's commands go to the hub as stdin, through HubConnection (ADR 0036, ADR 0007).
  const [debugSession] = useState(
    () => new DebugSession((command) => void hub.writeStdin(command)),
  );
  const connection = useSyncExternalStore(hub.subscribe, hub.getSnapshot, getServerConnection);
  const settling = useSyncExternalStore(guard.subscribe, guard.waiting, getServerWaiting);
  const monitor = useSyncExternalStore(store.subscribe, store.getSnapshot, getServerMonitor);
  const debug = useSyncExternalStore(
    debugSession.subscribe,
    debugSession.getSnapshot,
    getServerDebug,
  );
  // Stop was pressed during a debug run: its end is "stopped", not "finished".
  const debugStopped = useRef(false);
  const [compiling, setCompiling] = useState(false);
  const [compileError, setCompileError] = useState<RunnerCompileError | null>(null);
  const [uploaded, setUploaded] = useState<UploadedProgram | null>(null);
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
    const offDebug = store.onDebugLine((line) => debugSession.push(line));
    let previous = hub.getSnapshot();
    const offState = hub.subscribe((next) => {
      // The live device values reader (useLiveDevices) is not the user's program: no notes.
      const say = wordsRef.current;
      if (!previous.flags.userProgramRunning && next.flags.userProgramRunning) {
        store.note('info', say('hub.note.started'));
        // A program sent without starting it has been started (the hub's centre button).
        setUploaded(null);
        // A program that is not a debug run: an ended debug run's bar goes away (ADR 0036).
        if (!debugSession.live) debugSession.close();
      }
      if (
        previous.flags.userProgramRunning &&
        !next.flags.userProgramRunning &&
        next.link.status === 'ready'
      ) {
        store.endOutput();
        store.note('info', say('hub.note.stopped'));
        debugSession.end(debugStopped.current ? 'stopped' : 'finished');
      }
      if (previous.link.status === 'ready' && next.link.status === 'disconnected') {
        setUploaded(null);
        debugSession.end(next.link.reason === 'lost' ? 'lost' : 'stopped');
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
    const offGuard = guard.watch();
    // Closing the tab, or loading it again, cannot wait for the hub. While a program runs the browser
    // asks first, and STOP reaches the robot meanwhile, whatever is answered (ADR 0007).
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hub.stopBeforeClosing()) return;
      if (debugSession.live) debugStopped.current = true;
      store.note('info', wordsRef.current('hub.note.closing'));
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    // Then it stops whatever still runs (best effort) and releases the hub.
    const onPageHide = () => hub.dispose();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
      offGuard();
      offState();
      offDebug();
      offOutput();
      // Another page, or a closed dialog: the site is still here to see STOP answered.
      void hub.leave();
    };
  }, [hub, guard, store, debugSession]);

  /**
   * Compiles every file, then runs them (`start`) or only sends them; resolves whether they went.
   * `hubDebug`: the files are the debug copy (ADR 0036), which only Debug sends (and runs).
   */
  const sendFiles = useCallback(
    async (files: readonly SourceFile[], start: boolean, hubDebug = false): Promise<boolean> => {
      setCompileError(null);
      setUploaded(null);
      setCompiling(true);
      // Compiles and packs every file; refuses the marked copy of Step by step (ADR 0028), and
      // the hub's debug copy unless Debug sends it.
      const outcome = await compileUpload(files, { hubDebug });
      setCompiling(false);
      const say = wordsRef.current;
      if (!outcome.ok) {
        const several = files.length > 1;
        setCompileError({ ...outcome.error, file: several ? outcome.file : null });
        // The compiler's own message stays as MicroPython writes it.
        const { message, line } = outcome.error;
        const text = line === null ? message : say('hub.note.nearLine', { message, n: line });
        store.note('error', `${several ? `${outcome.file}: ` : ''}${text}`);
        return false;
      }
      const result: UploadResult = start
        ? await hub.run(outcome.program).then((run) => (run.ok ? { ok: true, slot: null } : run))
        : await hub.upload(outcome.program);
      if (!result.ok) {
        // Stop pressed while the program was sent is no error: the program was not started.
        store.note(
          result.error.kind === 'stopped' ? 'info' : 'error',
          describeRunError(result.error, wordsRef.current),
        );
        return false;
      }
      if (start) return true;
      const { slot } = result;
      const link = hub.getSnapshot().link;
      const slots = link.status === 'ready' ? link.hub.capabilities.numSlots : null;
      setUploaded({ slot, slots, at: Date.now() });
      store.note(
        'info',
        slot === null
          ? wordsRef.current('hub.note.uploadedNoSlot')
          : wordsRef.current('hub.note.uploaded', { slot: slot + 1 }),
      );
      return true;
    },
    [hub, store],
  );

  const debugRun = useCallback(
    (copy: HubDebugCopy) => {
      if (!guard.mayStart()) return;
      debugStopped.current = false;
      debugSession.start(copy.blocks.length);
      void sendFiles(copy.files, true, true).then((started) => {
        if (!started) debugSession.end(debugStopped.current ? 'stopped' : 'failed');
      });
    },
    [guard, sendFiles, debugSession],
  );
  const runFiles = useCallback(
    (files: readonly SourceFile[]) => {
      if (!guard.mayStart()) return;
      void sendFiles(files, true);
    },
    [guard, sendFiles],
  );
  const uploadFiles = useCallback(
    (files: readonly SourceFile[]) => {
      void sendFiles(files, false);
    },
    [sendFiles],
  );
  const dismissUploaded = useCallback(() => setUploaded(null), []);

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
    if (debugSession.live) debugStopped.current = true;
    guard.stopPressed();
    void hub.stop();
  }, [hub, guard, debugSession]);
  const debugNext = useCallback(() => debugSession.next(), [debugSession]);
  const debugContinue = useCallback(() => debugSession.continue(), [debugSession]);
  const debugClose = useCallback(() => debugSession.close(), [debugSession]);
  const sendInput = useCallback(
    (text: string) => {
      // During a debug run stdin carries the debug commands only (ADR 0036): typed text there
      // could hide one from the hub, which reads only the last byte waiting.
      if (debugSession.live) return;
      store.note('in', text);
      void hub.writeStdin(`${text}\n`);
    },
    [hub, store, debugSession],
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
    settling,
    mayStart: guard.mayStart,
    connect,
    connectUsb,
    usbAvailable,
    disconnect,
    runSource,
    runFiles,
    uploadFiles,
    uploaded,
    dismissUploaded,
    stop,
    debugRun,
    debug,
    debugNext,
    debugContinue,
    debugClose,
    sendInput,
    clearText,
    clearPlot,
    setPlotPaused,
    exportText,
    live,
  };
}
