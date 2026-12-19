'use client';

import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  hubPortsStep,
  initialHubPorts,
  type HubPortsState,
  type ModelDevice,
} from '@/lib/robots/hub-ports';
import { useHubRunner, type HubRunner } from './useHubRunner';

/** How often the time passes for the steps: the 20 seconds, and the result's lit rows. */
const TICK_MS = 250;

export interface HubPorts {
  /** The hub's connection and its live values (ADR 0009). */
  readonly runner: HubRunner;
  readonly state: HubPortsState;
  readonly next: () => void;
  readonly wrong: () => void;
  readonly tryAgain: () => void;
  readonly notPlugged: () => void;
}

/**
 * The robot's ports from the hub (docs/adr/0037-ports-from-the-hub.md): the live values reader
 * through `useHubRunner` (read-only; the user's program always wins, ADR 0009), and the steps'
 * reducer (src/lib/robots/hub-ports.ts) given each reading and the time. It is the only code of
 * the panel that touches the hub, and only through HubConnection: the panel's own Connect hub, and
 * its unmount lets the hub go (STOP first if anything runs, ADR 0007).
 */
export function useHubPorts(devices: readonly ModelDevice[]): HubPorts {
  const runner = useHubRunner({ liveDevices: true });
  const { connection, live } = runner;
  const [state, dispatch] = useReducer(hubPortsStep, devices, initialHubPorts);

  // Each reading, with when it came.
  const reading = live.snapshot.reading;
  useEffect(() => {
    if (reading) dispatch({ type: 'reading', reading, at: performance.now() });
  }, [reading]);

  // The time passes.
  useEffect(() => {
    const timer = setInterval(() => dispatch({ type: 'tick', at: performance.now() }), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // The readings stopped (a program runs on the hub, the reader ended, live values were switched
  // off): a step watches again from the next reading, which a new reader reads afresh.
  useEffect(() => {
    if (live.status !== 'live') dispatch({ type: 'paused' });
  }, [live.status]);

  // The hub's centre button stopped the reader, then started the robot's program: once that
  // program ends, the ports are read again (D8, check 63). Only then: resuming as soon as the
  // button stopped the reader would start it again before the child could start the program.
  const { resume } = live;
  const status = useRef(live.status);
  useEffect(() => {
    if (status.current === 'paused' && live.status === 'stopped') resume();
    status.current = live.status;
  }, [live.status, resume]);

  // A lost (or closed) link: the panel offers Connect hub again (D8).
  const ready = connection.link.status === 'ready';
  const wasReady = useRef(false);
  useEffect(() => {
    if (wasReady.current && !ready) dispatch({ type: 'lost' });
    wasReady.current = ready;
  }, [ready]);

  const next = useCallback(() => dispatch({ type: 'next' }), []);
  const wrong = useCallback(() => dispatch({ type: 'wrong' }), []);
  const tryAgain = useCallback(() => dispatch({ type: 'tryAgain' }), []);
  const notPlugged = useCallback(() => dispatch({ type: 'notPlugged' }), []);
  return { runner, state, next, wrong, tryAgain, notPlugged };
}
