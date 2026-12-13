/**
 * Hardware test session: the pure state behind the /hardware-test page.
 *
 * The steps are the ones in docs/compatibility.md, "How to verify a row on hardware". Change both
 * together. The session is plain, serialisable data, so it can be kept in the browser's storage
 * and rebuilt into a report at any time.
 */

import type { DisconnectReason, HubProbeState } from '../ble/hub-probe';
import { CHECK_TITLES } from '../compat/checks';
import { english, phrase, type Phrase } from '../i18n/phrase';
import { translate, type WordKey } from '../i18n/words';
import type { TestEnvironment } from './environment';

export const SESSION_SCHEMA = 1;

/** The event log keeps the first entries of a session; later entries are counted, not kept. */
export const MAX_LOG_ENTRIES = 100;

/** Uncaught error messages kept as samples for the report. */
export const MAX_UNCAUGHT_SAMPLES = 5;

export type PickerAnswer = 'yes' | 'no';

export type UncaughtKind = 'error' | 'rejection' | 'csp-violation';

export interface RecordedHub {
  readonly name: string | null;
  readonly firmwareRevision: string;
  readonly protocolRevision: string;
}

export interface CompatSummary {
  readonly ready: boolean;
  /** Titles of the required checks that failed. */
  readonly failedChecks: readonly string[];
}

export interface UncaughtCounts {
  readonly errors: number;
  readonly rejections: number;
  readonly cspViolations: number;
}

export interface LogEntry {
  /** Milliseconds since the session started. */
  readonly atMs: number;
  readonly text: string;
}

export interface HardwareTestSession {
  readonly schema: typeof SESSION_SCHEMA;
  /** ISO 8601 timestamps. */
  readonly startedAt: string;
  readonly updatedAt: string;
  readonly environment: TestEnvironment | null;
  readonly compat: CompatSummary | null;
  readonly pickerOpened: boolean;
  readonly cancelObserved: boolean;
  readonly pickerAnswer: PickerAnswer | null;
  /** The most recent successful read of the hub information. */
  readonly hub: RecordedHub | null;
  /** The most recent probe error, as "Title: message". */
  readonly lastProbeError: string | null;
  /** The link dropped after the hub information was read (step 5). */
  readonly connectionLossObserved: boolean;
  readonly uncaught: UncaughtCounts;
  readonly uncaughtSamples: readonly string[];
  readonly log: readonly LogEntry[];
  readonly droppedLogEntries: number;
}

export type SessionEvent =
  | { readonly type: 'environment'; readonly environment: TestEnvironment }
  | { readonly type: 'compat'; readonly compat: CompatSummary }
  | { readonly type: 'probe'; readonly state: HubProbeState }
  | { readonly type: 'picker-answer'; readonly answer: PickerAnswer }
  | { readonly type: 'uncaught'; readonly kind: UncaughtKind; readonly message: string };

export function createSession(now: Date): HardwareTestSession {
  const iso = now.toISOString();
  return {
    schema: SESSION_SCHEMA,
    startedAt: iso,
    updatedAt: iso,
    environment: null,
    compat: null,
    pickerOpened: false,
    cancelObserved: false,
    pickerAnswer: null,
    hub: null,
    lastProbeError: null,
    connectionLossObserved: false,
    uncaught: { errors: 0, rejections: 0, cspViolations: 0 },
    uncaughtSamples: [],
    log: [],
    droppedLogEntries: 0,
  };
}

/** A fresh session that keeps what is known about the browser (environment, checks). */
export function restartSession(session: HardwareTestSession, now: Date): HardwareTestSession {
  return { ...createSession(now), environment: session.environment, compat: session.compat };
}

function hubLabel(name: string | null): string {
  return name ? `“${name}”` : 'the hub';
}

/** Applies one event. Returns the same object when the event changes nothing. */
export function applyEvent(
  session: HardwareTestSession,
  event: SessionEvent,
  now: Date,
): HardwareTestSession {
  const next = reduce(session, event);
  if (next === null) return session;
  const { changes, log } = next;
  let updated: HardwareTestSession = { ...session, ...changes, updatedAt: now.toISOString() };
  if (log) updated = appendLog(updated, log, now);
  return updated;
}

function reduce(
  session: HardwareTestSession,
  event: SessionEvent,
): { changes: Partial<HardwareTestSession>; log?: string } | null {
  switch (event.type) {
    case 'environment':
      return { changes: { environment: event.environment } };
    case 'compat':
      // A re-run with the same outcome (a reload, "Run checks again") changes nothing.
      if (sameCompat(session.compat, event.compat)) return null;
      return {
        changes: { compat: event.compat },
        log: event.compat.ready
          ? 'Compatibility checks passed'
          : `Compatibility checks failed: ${event.compat.failedChecks.join(', ') || 'unknown'}`,
      };
    case 'picker-answer':
      return {
        changes: { pickerAnswer: event.answer },
        log: `Tester answered “${event.answer}”: the picker listed only Pybricks hubs`,
      };
    case 'uncaught':
      return {
        changes: {
          uncaught: countUncaught(session.uncaught, event.kind),
          uncaughtSamples:
            session.uncaughtSamples.length < MAX_UNCAUGHT_SAMPLES
              ? [...session.uncaughtSamples, `${uncaughtLabel(event.kind)}: ${event.message}`]
              : session.uncaughtSamples,
        },
        log: `${uncaughtLabel(event.kind)}: ${event.message}`,
      };
    case 'probe':
      return reduceProbe(event.state);
  }
}

function reduceProbe(
  state: HubProbeState,
): { changes: Partial<HardwareTestSession>; log?: string } | null {
  switch (state.status) {
    case 'idle':
      return null;
    case 'requesting':
      return { changes: { pickerOpened: true }, log: 'Device picker opened' };
    case 'no-device-selected':
      return {
        changes: { cancelObserved: true },
        log: 'Device picker closed without a hub: the app showed “No hub selected”',
      };
    case 'connecting':
      return { changes: {}, log: `Connecting to ${hubLabel(state.deviceName)}` };
    case 'connected':
      return {
        changes: {
          hub: {
            name: state.hub.name,
            firmwareRevision: state.hub.firmwareRevision,
            protocolRevision: state.hub.protocolRevision,
          },
        },
        log: `Connected to ${hubLabel(state.hub.name)}: firmware “${state.hub.firmwareRevision}”, protocol “${state.hub.protocolRevision}”`,
      };
    case 'disconnected':
      return reduceDisconnect(state.reason, state.deviceName);
    case 'error': {
      const text = `${state.error.title}: ${state.error.message}`;
      return { changes: { lastProbeError: text }, log: `Error: ${text}` };
    }
  }
}

function reduceDisconnect(
  reason: DisconnectReason,
  deviceName: string | null,
): { changes: Partial<HardwareTestSession>; log: string } {
  switch (reason) {
    case 'connection-lost':
      return {
        changes: { connectionLossObserved: true },
        log: `Connection to ${hubLabel(deviceName)} lost: the app showed “Hub disconnected”`,
      };
    case 'connection-lost-during-setup':
      return {
        changes: {},
        log: `Connection to ${hubLabel(deviceName)} lost before its information was read`,
      };
    case 'user':
      return { changes: {}, log: 'Disconnected by the tester (Disconnect button)' };
  }
}

function sameCompat(a: CompatSummary | null, b: CompatSummary): boolean {
  return (
    a !== null &&
    a.ready === b.ready &&
    a.failedChecks.length === b.failedChecks.length &&
    a.failedChecks.every((title, index) => title === b.failedChecks[index])
  );
}

function countUncaught(counts: UncaughtCounts, kind: UncaughtKind): UncaughtCounts {
  switch (kind) {
    case 'error':
      return { ...counts, errors: counts.errors + 1 };
    case 'rejection':
      return { ...counts, rejections: counts.rejections + 1 };
    case 'csp-violation':
      return { ...counts, cspViolations: counts.cspViolations + 1 };
  }
}

function uncaughtLabel(kind: UncaughtKind): string {
  switch (kind) {
    case 'error':
      return 'Uncaught error';
    case 'rejection':
      return 'Unhandled promise rejection';
    case 'csp-violation':
      return 'Blocked by the Content Security Policy';
  }
}

function appendLog(session: HardwareTestSession, text: string, now: Date): HardwareTestSession {
  if (session.log.length >= MAX_LOG_ENTRIES) {
    return { ...session, droppedLogEntries: session.droppedLogEntries + 1 };
  }
  const atMs = Math.max(0, now.getTime() - Date.parse(session.startedAt));
  return { ...session, log: [...session.log, { atMs, text }] };
}

// ---------------------------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------------------------

export type TestMode =
  /** The compatibility checks have not finished yet. */
  | 'pending'
  /** The five-step test for a supported (or untested) browser and platform. */
  | 'supported'
  /** The browser cannot use Web Bluetooth: verify the unsupported-browser behaviour instead. */
  | 'unsupported';

export type StepId = 'checks' | 'cancel' | 'picker' | 'hub-info' | 'hub-off' | 'unsupported';

export type StepStatus = 'pass' | 'fail' | 'waiting' | 'answer-needed';

export interface StepResult {
  readonly id: StepId;
  readonly number: number;
  /** In English, as the report says it; `words` is the page's, in any language (ADR 0029). */
  readonly title: string;
  readonly status: StepStatus;
  /** What happened, or what to do next. */
  readonly detail: string;
  readonly words: { readonly title: Phrase; readonly detail: Phrase };
}

function stepResult(
  id: StepId,
  number: number,
  title: WordKey,
  status: StepStatus,
  detail: Phrase,
): StepResult {
  const words = { title: phrase(title), detail };
  return { id, number, title: english(words.title), status, detail: english(detail), words };
}

/** The compatibility checks' English titles (as a session keeps them), each in any language. */
const CHECK_TITLE_WORDS: ReadonlyMap<string, Phrase> = new Map(
  Object.values(CHECK_TITLES).map((key) => [translate('en', key), phrase(key)]),
);

/** The failed checks, each said in the page's language when it is a check this page knows. */
function failedChecks(titles: readonly string[]): readonly (string | Phrase)[] {
  return titles.map((title) => CHECK_TITLE_WORDS.get(title) ?? title);
}

export function testMode(session: HardwareTestSession): TestMode {
  if (session.compat === null) return 'pending';
  if (session.compat.ready) return 'supported';
  // A supported browser can fail a check for a fixable reason (Bluetooth switched off): keep the
  // supported test, where step 1 shows the failure and "Run checks again" can recover.
  return session.environment?.support === 'supported' ? 'supported' : 'unsupported';
}

export function uncaughtExceptionCount(session: HardwareTestSession): number {
  return session.uncaught.errors + session.uncaught.rejections;
}

export function deriveSteps(session: HardwareTestSession): readonly StepResult[] {
  if (testMode(session) === 'unsupported') {
    const titles = session.compat?.failedChecks ?? [];
    const failed = titles.length > 0 ? failedChecks(titles) : phrase('hwtest.unknown');
    return [
      stepResult(
        'unsupported',
        1,
        'hwtest.step.unsupported.title',
        'pass',
        phrase('hwtest.step.unsupported', { failed }),
      ),
    ];
  }
  return [
    checksStep(session),
    cancelStep(session),
    pickerStep(session),
    hubInfoStep(session),
    hubOffStep(session),
  ];
}

function checksStep(session: HardwareTestSession): StepResult {
  const step = (status: StepStatus, detail: Phrase) =>
    stepResult('checks', 1, 'hwtest.step.checks.title', status, detail);
  if (session.compat === null) return step('waiting', phrase('compat.checking'));
  if (session.compat.ready) return step('pass', phrase('hwtest.step.checks.pass'));
  return step(
    'fail',
    phrase('hwtest.step.checks.fail', { failed: failedChecks(session.compat.failedChecks) }),
  );
}

function cancelStep(session: HardwareTestSession): StepResult {
  const step = (status: StepStatus, detail: WordKey) =>
    stepResult('cancel', 2, 'hwtest.step.cancel.title', status, phrase(detail));
  return session.cancelObserved
    ? step('pass', 'hwtest.step.cancel.pass')
    : step('waiting', 'hwtest.step.cancel.todo');
}

function pickerStep(session: HardwareTestSession): StepResult {
  const step = (status: StepStatus, detail: WordKey) =>
    stepResult('picker', 3, 'hwtest.step.picker.title', status, phrase(detail));
  if (session.pickerAnswer === 'yes') return step('pass', 'hwtest.step.picker.yes');
  if (session.pickerAnswer === 'no') return step('fail', 'hwtest.step.picker.no');
  if (session.pickerOpened) return step('answer-needed', 'hwtest.step.picker.ask');
  return step('waiting', 'hwtest.step.picker.todo');
}

function hubInfoStep(session: HardwareTestSession): StepResult {
  const step = (status: StepStatus, detail: Phrase) =>
    stepResult('hub-info', 4, 'hwtest.step.hubInfo.title', status, detail);
  const { hub } = session;
  if (hub) {
    if (!hub.firmwareRevision || !hub.protocolRevision) {
      return step('fail', phrase('hwtest.step.hubInfo.empty'));
    }
    return step(
      'pass',
      phrase('hwtest.step.hubInfo.pass', {
        name: hub.name ? phrase('hub.quoted', { name: hub.name }) : phrase('hwtest.noneReported'),
        firmware: hub.firmwareRevision,
        protocol: hub.protocolRevision,
      }),
    );
  }
  if (session.lastProbeError) {
    // The error as the session recorded it, in English, for the report.
    return step('fail', phrase('hwtest.step.hubInfo.error', { error: session.lastProbeError }));
  }
  return step('waiting', phrase('hwtest.step.hubInfo.todo'));
}

function hubOffStep(session: HardwareTestSession): StepResult {
  const step = (status: StepStatus, detail: Phrase) =>
    stepResult('hub-off', 5, 'hwtest.step.hubOff.title', status, detail);
  const exceptions = uncaughtExceptionCount(session);
  if (!session.connectionLossObserved) return step('waiting', phrase('hwtest.step.hubOff.todo'));
  if (exceptions === 0) return step('pass', phrase('hwtest.step.hubOff.pass'));
  return step(
    'fail',
    phrase(exceptions === 1 ? 'hwtest.step.hubOff.failOne' : 'hwtest.step.hubOff.failMany', {
      n: exceptions,
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Live guidance: which step to do now, given the hub probe's current status
// ---------------------------------------------------------------------------------------------

export type ProbeStatus = HubProbeState['status'];

function isLinked(status: ProbeStatus): boolean {
  return status === 'connecting' || status === 'connected';
}

/**
 * The step the tester should do next. Usually the first step that has not passed; but while a hub
 * is connected, step 2 (which needs the picker) cannot be done, so step 5 (turn the hub off) comes
 * first.
 */
export function currentStepId(
  steps: readonly StepResult[],
  probeStatus: ProbeStatus,
): StepId | undefined {
  const open = steps.filter((step) => step.status !== 'pass');
  if (isLinked(probeStatus)) {
    const hubOff = open.find((step) => step.id === 'hub-off');
    if (hubOff) return hubOff.id;
  }
  return open[0]?.id;
}

/** Extra instruction for a step that depends on the live connection, or `null`; any language. */
export function liveHintWords(stepId: StepId, probeStatus: ProbeStatus): Phrase | null {
  if (stepId === 'cancel' && isLinked(probeStatus)) return phrase('hwtest.hint.disconnectFirst');
  if (stepId === 'hub-off' && probeStatus === 'connected') return phrase('hwtest.hint.turnOff');
  return null;
}

/** The same in English. */
export function liveHint(stepId: StepId, probeStatus: ProbeStatus): string | null {
  const words = liveHintWords(stepId, probeStatus);
  return words === null ? null : english(words);
}

export interface TestSummary {
  readonly mode: TestMode;
  readonly passed: number;
  readonly total: number;
  /** Every step has a final result (pass or fail). */
  readonly complete: boolean;
  /** Every step passed. */
  readonly allPassed: boolean;
}

export function summarize(session: HardwareTestSession): TestSummary {
  const steps = deriveSteps(session);
  const passed = steps.filter((step) => step.status === 'pass').length;
  const complete = steps.every((step) => step.status === 'pass' || step.status === 'fail');
  return {
    mode: testMode(session),
    passed,
    total: steps.length,
    complete,
    allPassed: complete && passed === steps.length,
  };
}
