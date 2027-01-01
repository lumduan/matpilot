'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ConnectButton } from '@/components/hub/ConnectButton';
import { linkSummary, programSummary } from '@/components/hub/status';
import { Icon } from '@/components/Icon';
import { Say } from '@/components/Say';
import { useHubPorts } from '@/hooks/useHubPorts';
import { useWords } from '@/hooks/useLocale';
import type { PortName } from '@/lib/blocks/pybricks';
import type { LiveDevice } from '@/lib/devices/live';
import { isWordKey, sayPhrase } from '@/lib/i18n/phrase';
import type { Words } from '@/lib/i18n/words';
import type { ModelChoices } from '@/lib/ldraw/apply-model';
import type { ModelRobot } from '@/lib/ldraw/robot-from-model';
import { MOTOR_TYPES, type MotorType } from '@/lib/robots/profile';
import {
  MOTOR_TYPE_IDS,
  MOVED,
  STEP_TIMEOUT_MS,
  LIT_MS,
  alsoPluggedIn,
  choicesFromRows,
  driveSizeOnHub,
  foundRows,
  modelDevices,
  nextQuestion,
  resultRows,
  stepsLeft,
  type DeviceClass,
  type HubDevice,
  type ModelDevice,
  type Plan,
  type ResultRow,
} from '@/lib/robots/hub-ports';
import { PanelPicture } from '../mats/panel-pictures';
import { ModelFromAbove } from './ModelDrawing';
import { MOTOR_PICTURES, SENSOR_PICTURES } from './part-pictures';
import { ROBOT_COLOURS } from './robot-colours';

/** What "Use these ports" (or Pick by hand) hands the dialog (ADR 0037 D6, D7). */
export interface HubPortsUse {
  readonly choices: ModelChoices;
  /** The rows used, for the dialog's marks: "from the hub", "was A", amber notes. */
  readonly rows: readonly ResultRow[];
  /** The drive motors' type, when the child pressed "Use … motors for the speeds". */
  readonly driveMotor: MotorType | null;
  /** Pick by hand: only what was found so far. */
  readonly partial: boolean;
}

/** A device's kind in words, by the type id the hub reports (src/lib/devices/live.ts). */
export function kindWords(words: Words, typeId: number | null): string {
  const key = `hub.device.${typeId}`;
  return typeId !== null && isWordKey(key)
    ? words(key)
    : words('hub.device.unknown', { id: typeId ?? '?' });
}

/** The first letter as a capital, for English; a Thai text is unchanged. */
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A device in words: `the` for a sentence ("the left wheel", "Motor 1"), `name` for a row's title
 * ("Left wheel").
 */
export function deviceWords(
  words: Words,
  device: ModelDevice,
  devices: readonly ModelDevice[],
  start: ModelChoices,
): { readonly the: string; readonly name: string } {
  if (device.role === 'left' || device.role === 'right') {
    const side = words(`hubPorts.side.${device.role}`);
    return {
      the: words('hubPorts.theWheel', { side }),
      name: capital(words('hubPorts.wheel', { side })),
    };
  }
  if (device.role === 'motor') {
    const name = start.motors[device.index]?.name.trim() || device.tag;
    return { the: name, name };
  }
  const kind = kindWords(words, device.typeId);
  if (device.side) {
    const side = words(`hubPorts.side.${device.side}`);
    return {
      the: words('hubPorts.theSensor', { side, kind }),
      name: capital(words('hubPorts.sensor', { side, kind })),
    };
  }
  const alone = devices.filter((each) => each.cls === device.cls).length === 1;
  if (alone) return { the: words('hubPorts.theOnly', { kind }), name: capital(kind) };
  const tagged = words('hubPorts.tagged', { kind, tag: device.tag });
  return { the: tagged, name: capital(tagged) };
}

/** A result row's notes (D6): another size, or where to plug a missing device in. */
export function rowNotes(words: Words, row: ResultRow): string[] {
  const notes: string[] = [];
  if (row.otherSize) {
    notes.push(
      words('hubPorts.sizeNote', {
        hub: kindWords(words, row.hubTypeId),
        model: kindWords(words, row.device.typeId),
      }),
    );
  }
  if (row.how === 'missing') {
    notes.push(
      row.emptyPort
        ? words('hubPorts.missingNote', { port: row.port })
        : words('hubPorts.missingFull'),
    );
  }
  return notes;
}

/** A device on the hub, as it is: a motor by its size, a sensor by its kind. */
function DevicePicture({ cls, typeId }: { cls: DeviceClass; typeId: number }) {
  const motor = MOTOR_TYPES.find((each) => MOTOR_TYPE_IDS[each.value] === typeId)?.value;
  return (
    <PanelPicture
      name={cls === 'motor' ? MOTOR_PICTURES[motor ?? 'spike-medium'] : SENSOR_PICTURES[cls]}
      colour={cls === 'motor' ? ROBOT_COLOURS.motors : ROBOT_COLOURS.sensors}
      size={34}
    />
  );
}

/** A reading as the readouts show it. */
function readingText(words: Words, device: LiveDevice | null): string {
  if (!device) return '—';
  switch (device.kind) {
    case 'motor':
      return `${device.angle}°`;
    case 'color':
      return `${device.reflection} %`;
    case 'distance':
      return device.distance === null ? words('hub.device.nothing') : `${device.distance} mm`;
    case 'force':
      return device.pressed ? words('hubPorts.pressed') : words('hubPorts.notPressed');
    case 'other':
      return '—';
  }
}

function Stepper({ stage }: { stage: number }) {
  const words = useWords();
  const names = [
    words('hubPorts.stage.connect'),
    words('hubPorts.stage.read'),
    words('hubPorts.stage.apart'),
    words('hubPorts.stage.check'),
  ];
  return (
    <ol className="hub-ports-stages" aria-label={words('hubPorts.stages')}>
      {names.map((name, index) => (
        <li
          key={name}
          className={index === stage ? 'now' : index < stage ? 'done' : undefined}
          aria-current={index === stage ? 'step' : undefined}
        >
          <span className="hub-ports-dot" aria-hidden="true">
            {index < stage ? <Icon name="check" /> : index + 1}
          </span>
          {name}
        </li>
      ))}
    </ol>
  );
}

/**
 * "Fill in from the hub…" in the LEGO model dialog (ADR 0037): connects to the hub, reads which
 * kind of device is on each port through live values (read-only, ADR 0009), tells two of a kind
 * apart while the child turns a wheel or covers a sensor, and ends on a result list. Nothing in
 * the dialog changes until Use these ports; nothing is saved until Use these numbers (D6, D7).
 * Closing it lets the hub go (useHubRunner's unmount).
 */
export function HubPortsPanel({
  found,
  start,
  onUse,
  onCancel,
}: {
  found: ModelRobot;
  /** The dialog's ports when the panel opened. */
  start: ModelChoices;
  onUse: (use: HubPortsUse) => void;
  onCancel: () => void;
}) {
  const words = useWords();
  const devices = useMemo(() => modelDevices(found), [found]);
  const { runner, state, next, wrong, tryAgain, notPlugged } = useHubPorts(devices);
  const { connection, live } = runner;
  const [useSize, setUseSize] = useState(false);
  const ready = connection.link.status === 'ready';
  const status =
    programSummary(connection, runner.compiling, words) ?? linkSummary(connection, words);
  const plan = state.plan;
  const rows = useMemo(
    () => (plan ? resultRows(plan, devices, state.hub, start) : []),
    [plan, devices, state.hub, start],
  );
  const say = (device: ModelDevice) => deviceWords(words, device, devices, start);
  const byTag = (tag: string) => devices.find((device) => device.tag === tag)!;

  const pickByHand = () => {
    const picked = foundRows(rows);
    onUse({
      choices: choicesFromRows(start, picked),
      rows: picked,
      driveMotor: null,
      partial: true,
    });
  };

  const stage = !ready
    ? 0
    : state.phase === 'waiting' || state.phase === 'sees'
      ? 1
      : state.phase === 'result'
        ? 3
        : 2;

  // What stops the reading, if anything: said above the step (D8).
  let hold: ReactNode = null;
  if (ready) {
    if (live.status === 'unsupported') {
      hold = <p className="notice notice-error">{words('hub.live.noFirmware')}</p>;
    } else if (live.status === 'off') {
      hold = (
        <div className="notice notice-warn">
          <p>{words('hubPorts.liveOff')}</p>
          <button
            type="button"
            className="button button-small"
            onClick={() => live.setEnabled(true)}
            data-testid="hub-ports-live-on"
          >
            {words('lines.liveOn')}
          </button>
        </div>
      );
    } else if (live.status === 'paused') {
      hold = (
        <p className="notice notice-warn" role="status" data-testid="hub-ports-busy">
          {words('hubPorts.busy')}
        </p>
      );
    } else if (live.status === 'stopped' || live.status === 'error') {
      hold = (
        <div
          className={`notice ${live.status === 'error' ? 'notice-error' : 'notice-warn'}`}
          role="status"
          data-testid="hub-ports-stopped"
        >
          <p>
            {live.status === 'error'
              ? words('hubPorts.error', {
                  why: live.error ? sayPhrase(words, live.error) : words('hub.live.error'),
                })
              : words('hubPorts.stopped')}
          </p>
          <button type="button" className="button button-small" onClick={live.resume}>
            {words('hubPorts.readAgain')}
          </button>
        </div>
      );
    }
  }

  const note = state.note && (
    <p className="notice" role="status" data-testid="hub-ports-note">
      {words(state.note === 'kept' ? 'hubPorts.kept' : 'hubPorts.startOver')}
    </p>
  );

  let body: ReactNode = null;
  if (!ready) {
    body = state.lost ? (
      <p className="notice notice-error" role="alert" data-testid="hub-ports-lost">
        <Icon name="unplug" /> {words('hubPorts.lost')}
      </p>
    ) : (
      <p>{words('hubPorts.connectIntro')}</p>
    );
  } else if (state.phase === 'waiting' || !plan) {
    body = !hold && (
      <p className="field-hint" aria-live="polite" data-testid="hub-ports-reading">
        {words('hubPorts.reading')}
      </p>
    );
  } else if (state.phase === 'sees') {
    body = (
      <SeesView
        plan={plan}
        hub={state.hub}
        say={say}
        byTag={byTag}
        onNext={next}
        onCancel={onCancel}
      />
    );
  } else if (state.phase === 'step') {
    body = (
      <StepView
        found={found}
        plan={plan}
        state={state}
        say={say}
        byTag={byTag}
        onTryAgain={tryAgain}
        onNotPlugged={notPlugged}
        onPickByHand={pickByHand}
      />
    );
  } else if (state.phase === 'found' && state.lastFound) {
    const { tag, port, before } = state.lastFound;
    const followed = Object.entries(plan.found).filter(
      ([other, each]) => each.how === 'left' && !before.found[other],
    );
    const missingNow = plan.missing.filter((other) => !before.missing.includes(other));
    body = (
      <div className="hub-ports-step">
        <ModelFromAbove robot={found} mark={byTag(tag)} title={say(byTag(tag)).name} />
        <div className="hub-ports-step-text">
          <div className="notice notice-ok" role="status" data-testid="hub-ports-found">
            <p>
              <Icon name="check" /> {words('hubPorts.foundIt', { port, what: say(byTag(tag)).the })}
            </p>
            {followed.map(([other, each]) => (
              <p key={other}>
                {words('hubPorts.soOther', { what: say(byTag(other)).the, port: each.port })}
              </p>
            ))}
            {missingNow.map((other) => (
              <p key={other}>{words('hubPorts.soMissing', { what: say(byTag(other)).the })}</p>
            ))}
          </div>
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              onClick={next}
              data-testid="hub-ports-next"
            >
              {nextQuestion(plan) ? words('hubPorts.next') : words('hubPorts.seeResult')}
            </button>
            <button type="button" className="button" onClick={wrong} data-testid="hub-ports-wrong">
              {words('hubPorts.wrongOne')}
            </button>
          </div>
        </div>
      </div>
    );
  } else if (state.phase === 'result') {
    const size = driveSizeOnHub(rows);
    const also = alsoPluggedIn(plan, state.hub);
    body = (
      <>
        <h4>{words('hubPorts.resultTitle')}</h4>
        <ul className="hub-ports-result" data-testid="hub-ports-result">
          {rows.map((row) => {
            const lit = state.lit[row.port];
            const on = row.how !== 'missing' && lit !== undefined && state.now - lit < LIT_MS;
            const warn = row.how === 'missing' || row.otherSize;
            return (
              <li
                key={row.device.tag}
                className={[warn ? 'warn' : row.was ? 'changed' : '', on ? 'lit' : '']
                  .filter(Boolean)
                  .join(' ')}
                data-testid={`hub-ports-row-${row.device.tag}`}
                data-port={row.port}
                data-how={row.how}
                data-lit={on ? 'yes' : undefined}
              >
                <span className="model-tag-chip">{row.device.tag}</span>
                <span className="hub-ports-what">
                  <span>
                    <strong>{say(row.device).name}</strong>
                    {row.device.cls === 'motor' && row.device.typeId !== null
                      ? ` · ${kindWords(words, row.device.typeId)}`
                      : ''}
                  </span>
                  <small>
                    <Icon name={row.how === 'missing' ? 'warning' : 'check'} />{' '}
                    {row.how === 'only'
                      ? words('hubPorts.how.only', { kind: kindWords(words, row.hubTypeId) })
                      : row.how === 'moved'
                        ? words(`hubPorts.how.${row.device.cls}`)
                        : row.how === 'left'
                          ? words('hubPorts.how.left')
                          : words('hubPorts.how.missing')}
                  </small>
                  {rowNotes(words, row).map((text) => (
                    <small key={text} className="hub-ports-note">
                      {text}
                    </small>
                  ))}
                </span>
                <span className="hub-ports-port">
                  <span className="hub-ports-letter">{row.port}</span>
                  {row.was && (
                    <span className="hub-ports-was">
                      {words('hubPorts.was', { port: row.was })}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        {also.length > 0 ? (
          <>
            <h4>{words('hubPorts.alsoTitle')}</h4>
            {also.map((device) => (
              <p
                key={device.port}
                className="notice notice-warn"
                data-testid={`hub-ports-also-${device.port}`}
              >
                {words(device.cls === null ? 'hubPorts.alsoUnknown' : 'hubPorts.alsoNote', {
                  port: device.port,
                  kind: kindWords(words, device.typeId),
                })}
              </p>
            ))}
          </>
        ) : (
          <p className="field-hint">{words('hubPorts.nothingElse')}</p>
        )}
        <p className="field-hint">{words('hubPorts.liveCheck')}</p>
        {size && (
          <label className="hub-ports-size">
            <input
              type="checkbox"
              checked={useSize}
              onChange={(event) => setUseSize(event.target.checked)}
              data-testid="hub-ports-use-size"
            />{' '}
            {words('hubPorts.useSize', { kind: words(`robots.motor.${size}`) })}
          </label>
        )}
        <div className="button-row">
          <button
            type="button"
            className="button button-primary"
            onClick={() =>
              onUse({
                choices: choicesFromRows(start, rows),
                rows,
                driveMotor: size && useSize ? size : null,
                partial: false,
              })
            }
            data-testid="hub-ports-use"
          >
            {words('hubPorts.usePorts')}
          </button>
          <button type="button" className="button" onClick={onCancel}>
            {words('model.cancel')}
          </button>
        </div>
      </>
    );
  }

  return (
    <section
      className="hub-ports"
      aria-label={words('hubPorts.fill')}
      data-testid="hub-ports"
      data-phase={state.phase}
    >
      <Stepper stage={stage} />
      <div className="calibrate-hub">
        <ConnectButton
          connection={connection}
          onConnect={runner.connect}
          onConnectUsb={runner.usbAvailable ? runner.connectUsb : undefined}
          onDisconnect={runner.disconnect}
        />
        <span className="field-hint" aria-live="polite">
          {status}
        </span>
      </div>
      {hold}
      {ready && note}
      {body}
      {(!ready || state.phase === 'waiting') && (
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={onCancel}
            data-testid="hub-ports-cancel"
          >
            {words('model.cancel')}
          </button>
        </div>
      )}
    </section>
  );
}

/** What the hub sees on each port, with what each is for so far (the flow's step 2). */
function SeesView({
  plan,
  hub,
  say,
  byTag,
  onNext,
  onCancel,
}: {
  plan: Plan;
  hub: readonly HubDevice[];
  say: (device: ModelDevice) => { the: string; name: string };
  byTag: (tag: string) => ModelDevice;
  onNext: () => void;
  onCancel: () => void;
}) {
  const words = useWords();
  const ports: readonly PortName[] = ['A', 'B', 'C', 'D', 'E', 'F'];
  const role = (port: PortName): { readonly kind: string; readonly text: string } => {
    const owner = Object.entries(plan.found).find(([, each]) => each.port === port);
    if (owner) {
      const [tag, each] = owner;
      const device = byTag(tag);
      return {
        kind: 'ok',
        text:
          each.how === 'only'
            ? words('hubPorts.role.only', {
                what: say(device).name,
                kind: kindWords(words, hub.find((one) => one.port === port)?.typeId ?? null),
              })
            : say(device).name,
      };
    }
    const group = plan.groups.find((each) => each.cands.includes(port));
    if (group) {
      const wheels = group.needs.every(
        (tag) => byTag(tag).role !== 'motor' && byTag(tag).cls === 'motor',
      );
      return {
        kind: 'ask',
        text: words(
          group.cls !== 'motor'
            ? 'hubPorts.role.askSensor'
            : wheels
              ? 'hubPorts.role.askWheel'
              : 'hubPorts.role.askMotor',
        ),
      };
    }
    const device = hub.find((each) => each.port === port);
    if (device?.cls === null) return { kind: 'extra', text: words('hubPorts.role.unknown') };
    if (plan.extra.includes(port)) return { kind: 'extra', text: words('hubPorts.role.extra') };
    return { kind: '', text: '' };
  };
  return (
    <>
      <h4>{words('hubPorts.sees')}</h4>
      <ul className="hub-ports-grid" data-testid="hub-ports-sees">
        {ports.map((port) => {
          const device = hub.find((each) => each.port === port);
          if (!device) {
            return (
              <li key={port} className="empty" data-testid={`hub-ports-port-${port}`}>
                <span className="hub-ports-letter">{port}</span>
                <span className="hub-ports-kind">{words('hubPorts.empty')}</span>
              </li>
            );
          }
          const { kind, text } = role(port);
          return (
            <li key={port} className={kind} data-testid={`hub-ports-port-${port}`}>
              <span className="hub-ports-letter">{port}</span>
              <span className="hub-ports-kind">
                {device.cls && <DevicePicture cls={device.cls} typeId={device.typeId} />}
                {kindWords(words, device.typeId)}
              </span>
              {text && (
                <small>
                  {kind === 'ok' && <Icon name="check" />}
                  {kind === 'extra' && <Icon name="warning" />} {text}
                </small>
              )}
            </li>
          );
        })}
      </ul>
      {plan.missing.map((tag) => (
        <p key={tag} className="notice notice-warn" data-testid={`hub-ports-missing-${tag}`}>
          <Icon name="warning" /> {words('hubPorts.role.missing', { what: say(byTag(tag)).name })}
        </p>
      ))}
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          onClick={onNext}
          data-testid="hub-ports-next"
        >
          {nextQuestion(plan) ? words('hubPorts.nextApart') : words('hubPorts.seeResult')}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          {words('model.cancel')}
        </button>
      </div>
    </>
  );
}

/** One step: the device marked on the robot from above, what to do, and the candidates live. */
function StepView({
  found,
  plan,
  state,
  say,
  byTag,
  onTryAgain,
  onNotPlugged,
  onPickByHand,
}: {
  found: ModelRobot;
  plan: Plan;
  state: ReturnType<typeof useHubPorts>['state'];
  say: (device: ModelDevice) => { the: string; name: string };
  byTag: (tag: string) => ModelDevice;
  onTryAgain: () => void;
  onNotPlugged: () => void;
  onPickByHand: () => void;
}) {
  const words = useWords();
  const question = nextQuestion(plan);
  if (!question) return null;
  const device = byTag(question.tag);
  const what = say(device).the;
  const strong = <strong>{what}</strong>;
  const wheel = device.role === 'left' || device.role === 'right';
  const lift = wheel || (device.cls === 'color' && device.facing === 'down');
  const todo =
    device.cls === 'motor'
      ? wheel
        ? 'hubPorts.do.turn'
        : 'hubPorts.do.turnGently'
      : device.cls === 'force'
        ? 'hubPorts.do.press'
        : device.cls === 'color' && device.facing === 'down'
          ? 'hubPorts.do.under'
          : 'hubPorts.do.front';
  const sided = device.side === 'left' || device.side === 'right';
  const { watch } = state;
  const more =
    watch.message === 'more'
      ? device.cls === 'motor'
        ? wheel && question.cands.length === 2
          ? 'hubPorts.more.wheels'
          : 'hubPorts.more.motor'
        : 'hubPorts.more.sensor'
      : null;
  const done = state.history.length;
  return (
    <div className="hub-ports-step" data-testid="hub-ports-step" data-tag={question.tag}>
      <ModelFromAbove robot={found} mark={device} title={say(device).name} />
      <div className="hub-ports-step-text">
        <p className="field-hint">
          {words('hubPorts.stepOf', { n: done + 1, m: Math.max(done + stepsLeft(plan), done + 1) })}
        </p>
        <h4>{words('hubPorts.which', { what })}</h4>
        {lift && (
          <p>
            <Icon name="hand" /> {words('hubPorts.lift')}
          </p>
        )}
        <p className="hub-ports-todo">
          <Say k={todo} slots={{ what: strong }} />
        </p>
        {sided && <p className="field-hint">{words('hubPorts.leftIs')}</p>}
        <p className="field-hint">
          {words('hubPorts.watching', { ports: question.cands.join(', ') })}
        </p>
        <ul className="hub-ports-readouts" aria-live="off">
          {question.cands.map((port) => {
            const reading = state.reading?.ports[port] ?? null;
            const change = watch.change[port] ?? 0;
            const share = Math.min(100, (change / MOVED[question.cls]) * 100);
            return (
              <li
                key={port}
                className={change >= MOVED[question.cls] ? 'hot' : undefined}
                data-testid={`hub-ports-readout-${port}`}
              >
                <span className="hub-ports-readout-name">
                  {words('robots.portN', { port })} · {kindWords(words, reading?.typeId ?? null)}
                </span>
                <span className="hub-ports-bar" aria-hidden="true">
                  <span style={{ width: `${share}%` }} />
                </span>
                <span className="hub-ports-value">{readingText(words, reading)}</span>
              </li>
            );
          })}
        </ul>
        {more ? (
          <p className="notice notice-warn" role="alert" data-testid="hub-ports-more">
            <Icon name="warning" /> {words(more, { what })}
          </p>
        ) : watch.message === 'timeout' ? (
          <div className="notice notice-warn" role="alert" data-testid="hub-ports-timeout">
            <p>
              <Icon name="clock" />{' '}
              {words('hubPorts.timeout', { s: Math.round(STEP_TIMEOUT_MS / 1000) })}
            </p>
            <div className="button-row">
              <button
                type="button"
                className="button button-small"
                onClick={onTryAgain}
                data-testid="hub-ports-try-again"
              >
                {words('hubPorts.tryAgain')}
              </button>
              <button
                type="button"
                className="button button-small"
                onClick={onNotPlugged}
                data-testid="hub-ports-not-plugged"
              >
                {words('hubPorts.notPlugged')}
              </button>
            </div>
          </div>
        ) : (
          <p className="field-hint" data-testid="hub-ports-waiting">
            {words('hubPorts.waiting')}
          </p>
        )}
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={onPickByHand}
            data-testid="hub-ports-pick"
          >
            {words('hubPorts.pickByHand')}
          </button>
        </div>
      </div>
    </div>
  );
}
