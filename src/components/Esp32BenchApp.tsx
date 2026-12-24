'use client';

import { useState, type ReactNode } from 'react';
import { useEsp32Bench, type Esp32BenchControls } from '@/hooks/useEsp32Bench';
import { useWords } from '@/hooks/useLocale';
import {
  describePort,
  EXAMPLES,
  lightPins,
  PROGRAM_LIMIT,
  readablePins,
  pinToTry,
  type BenchState,
  type BenchStatus,
  type Chip,
  type ExampleId,
  type Guess,
  type LightAction,
  type PinsNow,
  type ReadKind,
  type RunEnd,
  type RunKind,
} from '@/lib/boards';
import { sayPhrase } from '@/lib/i18n/phrase';
import type { WordKey } from '@/lib/i18n/words';
import { MICROPYTHON } from '@/lib/links';
import { Icon } from './Icon';
import { Say } from './Say';

const STATUS_WORDS: Record<BenchStatus, WordKey> = {
  idle: 'bench.status.idle',
  choosing: 'bench.status.choosing',
  connecting: 'bench.status.connecting',
  ready: 'bench.status.ready',
  running: 'bench.status.running',
  stopping: 'bench.status.stopping',
  other: 'bench.status.other',
  stuck: 'bench.status.stuck',
  restarting: 'bench.status.restarting',
};

const GUESS_WORDS: Record<Guess, WordKey> = {
  silent: 'bench.other.silent',
  empty: 'bench.other.empty',
  'boot-loader': 'bench.other.bootLoader',
  'busy-micropython': 'bench.other.busy',
  'other-program': 'bench.other.program',
  unreadable: 'bench.other.unreadable',
};

const RUN_WORDS: Record<RunKind, WordKey> = {
  count: 'bench.bar.count',
  on: 'bench.bar.on',
  off: 'bench.bar.off',
  blink: 'bench.bar.blink',
  read: 'bench.bar.read',
  program: 'bench.bar.program',
};

const END_WORDS: Record<RunEnd, WordKey> = {
  finished: 'bench.end.finished',
  stopped: 'bench.end.stopped',
  error: 'bench.end.error',
  'not-heard': 'bench.end.notHeard',
  lost: 'bench.end.lost',
  garbled: 'bench.end.garbled',
  stuck: 'bench.end.stuck',
};

const PINS_WORDS: Record<PinsNow, WordKey> = {
  none: 'bench.pins.none',
  off: 'bench.pins.off',
  restarted: 'bench.pins.restarted',
  unknown: 'bench.pins.unknown',
};

const EXAMPLE_WORDS: Record<ExampleId, WordKey> = {
  blink: 'bench.program.blink',
  count: 'bench.program.count',
  fade: 'bench.program.fade',
  button: 'bench.program.button',
};

const LIGHT_WORDS: Record<LightAction, WordKey> = {
  on: 'bench.light.on',
  off: 'bench.light.off',
  blink: 'bench.light.blink',
};

/** The pins the forms start with before a board is there: a classic ESP32's. */
const FIRST = { light: 2, boot: 0 };

/** A link to MicroPython's own pages, in a new tab. */
function PageLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Card({ id, title, children }: { id: string; title: WordKey; children: ReactNode }) {
  const words = useWords();
  return (
    <section
      className="card bench-card"
      aria-labelledby={`bench-${id}`}
      data-testid={`bench-card-${id}`}
    >
      <h2 id={`bench-${id}`}>{words(title)}</h2>
      {children}
    </section>
  );
}

/** Client-side root of /lab/esp32. */
export function Esp32BenchApp() {
  const bench = useEsp32Bench();
  const words = useWords();
  const { state } = bench;
  const chip = state.facts?.chip ?? null;
  // A new board, or another chip: the forms start again from its pins.
  const board = state.facts ? (chip?.id ?? 'unknown') : 'none';

  return (
    <>
      <RunBar bench={bench} />
      <ConnectCard bench={bench} />
      <Card id="board" title="bench.board.title">
        {state.other ? (
          <OtherBoard bench={bench} other={state.other} />
        ) : state.facts ? (
          <Facts state={state} />
        ) : (
          <p className="muted">{words('bench.board.none')}</p>
        )}
        <Installing open={state.other !== null} />
      </Card>
      <CountCard bench={bench} />
      <LightCard key={`light-${board}`} bench={bench} chip={chip} />
      <ReadCard key={`read-${board}`} bench={bench} chip={chip} />
      <ProgramCard key={`program-${board}`} bench={bench} chip={chip} />
      <ReportCard bench={bench} />
    </>
  );
}

/** What runs now, and Stop: on the screen wherever the page is scrolled to. */
function RunBar({ bench: { state, stop } }: { bench: Esp32BenchControls }) {
  const words = useWords();
  const { run, status } = state;
  return (
    <div className="bench-bar" data-testid="bench-bar" data-status={status}>
      <span role="status">
        {status === 'stopping' || status === 'restarting'
          ? words(STATUS_WORDS[status])
          : run
            ? words(RUN_WORDS[run.kind], { pin: run.pin ?? '' })
            : words('bench.bar.none')}
      </span>
      <button
        type="button"
        className="button button-stop"
        onClick={stop}
        disabled={status !== 'running'}
        data-testid="bench-stop"
      >
        <Icon name="stop" /> {words('bench.stop')}
      </button>
    </div>
  );
}

function ConnectCard({ bench }: { bench: Esp32BenchControls }) {
  const words = useWords();
  const { state, supported } = bench;
  const { status, problem, lost, restartedOnOpen } = state;
  const connected = status !== 'idle' && status !== 'choosing';
  const free = status === 'idle' && supported === true;
  return (
    <Card id="connect" title="bench.connect.title">
      {supported === false && (
        <p className="notice notice-error" role="alert" data-testid="bench-unsupported">
          {words('bench.unsupported')}
        </p>
      )}
      <div className="button-row">
        {connected ? (
          <button type="button" className="button" onClick={bench.disconnect}>
            <Icon name="unplug" /> {words('hub.disconnect')}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="button button-primary"
              onClick={() => bench.connect(false)}
              disabled={!free}
              data-testid="bench-connect"
            >
              {words('bench.connect')}
            </button>
            <button
              type="button"
              className="button"
              onClick={() => bench.connect(true)}
              disabled={!free}
              data-testid="bench-connect-every"
            >
              {words('bench.connect.every')}
            </button>
          </>
        )}
      </div>
      <p role="status" data-testid="bench-status" data-status={status}>
        {words(STATUS_WORDS[status])}
        {restartedOnOpen !== null && (
          <span className="muted" data-testid="bench-opened">
            {' '}
            {words(restartedOnOpen ? 'bench.opened.restarted' : 'bench.opened.not')}
          </span>
        )}
      </p>
      {status === 'stuck' && (
        <div className="notice notice-error" role="alert" data-testid="bench-stuck">
          <p>{words('bench.stuck')}</p>
          <button type="button" className="button" onClick={bench.restart}>
            <Icon name="restart" /> {words('bench.restart')}
          </button>
        </div>
      )}
      {lost && (
        <p className="notice notice-warn" role="alert" data-testid="bench-lost">
          {words('bench.problem.lost')}
        </p>
      )}
      {problem && (
        <p className="notice notice-warn" role="alert" data-testid="bench-problem">
          {sayPhrase(words, problem)}
        </p>
      )}
      <details>
        <summary>{words('bench.list')}</summary>
        <ul className="plain-list">
          <li>{words('bench.list.cable')}</li>
          <li>{words('bench.list.every')}</li>
          <li>{words('bench.list.driver')}</li>
          <li>{words('bench.list.linux')}</li>
        </ul>
      </details>
      <details>
        <summary>{words('bench.lines')}</summary>
        <p>{words('bench.lines.text')}</p>
      </details>
    </Card>
  );
}

/** How the last run ended, and what is known about its pins, in the card it was started from. */
function LastRun({ state: { last }, kinds }: { state: BenchState; kinds: readonly RunKind[] }) {
  const words = useWords();
  if (!last || !kinds.includes(last.kind)) return null;
  const good = (last.end === 'finished' || last.end === 'stopped') && last.pins !== 'unknown';
  return (
    <div
      className={`notice ${last.pins === 'unknown' || last.end === 'error' ? 'notice-error' : good ? 'notice-ok' : 'notice-warn'}`}
      role="status"
      data-testid="bench-last"
      data-end={last.end}
      data-pins={last.pins}
    >
      <p className="bench-first">{words(END_WORDS[last.end])}</p>
      {last.error !== '' && <pre className="bench-error">{last.error}</pre>}
      <p>{words(PINS_WORDS[last.pins])}</p>
    </div>
  );
}

function Facts({ state }: { state: BenchState }) {
  const words = useWords();
  const { facts, port, interrupted } = state;
  if (!facts) return null;
  const unknown = words('bench.board.unknown');
  return (
    <>
      <dl className="hub-info" data-testid="bench-facts">
        <dt>{words('bench.board.software')}</dt>
        <dd>MicroPython {facts.version}</dd>
        <dt>{words('bench.board.chip')}</dt>
        <dd>{facts.chip?.name ?? unknown}</dd>
        <dt>{words('bench.board.name')}</dt>
        <dd>{facts.machine || unknown}</dd>
        <dt>{words('bench.board.free')}</dt>
        <dd>
          {facts.free === null
            ? unknown
            : words('bench.board.freeValue', { kb: Math.round(facts.free / 1024) })}
        </dd>
        {port && (
          <>
            <dt>{words('bench.board.usb')}</dt>
            <dd>{describePort(port)}</dd>
          </>
        )}
      </dl>
      {!facts.chip && <p className="notice notice-warn">{words('bench.board.unknownChip')}</p>}
      {interrupted && (
        <p className="notice notice-warn" data-testid="bench-interrupted">
          {words('bench.board.interrupted')}
        </p>
      )}
    </>
  );
}

/** Connected, and MicroPython did not answer: what was seen, and what to do. */
function OtherBoard({
  bench,
  other,
}: {
  bench: Esp32BenchControls;
  other: NonNullable<BenchState['other']>;
}) {
  const words = useWords();
  const { guess, chip, seen, relative, restarted } = other;
  return (
    <div data-testid="bench-other" data-guess={relative ? 'relative' : guess}>
      <div className="notice notice-warn">
        <p className="bench-first">
          <strong>{words('bench.other.title')}</strong>
        </p>
        <p>
          {relative ? words('bench.other.relative', { name: relative }) : words(GUESS_WORDS[guess])}
        </p>
      </div>
      <p>
        {chip && <>{words('bench.other.chip', { chip })} </>}
        {restarted && <>{words('bench.other.restarted')} </>}
        {words('bench.other.asked')}
      </p>
      {seen.trim() !== '' && (
        <>
          <h3 className="subheading">{words('bench.other.seen')}</h3>
          <pre className="monitor-output bench-seen" tabIndex={0} data-testid="bench-seen">
            {seen}
          </pre>
          <p className="field-hint">{words('bench.other.private')}</p>
        </>
      )}
      <div className="button-row">
        <button
          type="button"
          className="button"
          onClick={bench.restart}
          disabled={bench.state.status !== 'other'}
          data-testid="bench-again"
        >
          <Icon name="restart" /> {words('bench.other.again')}
        </button>
      </div>
      <h3 className="subheading">{words('bench.next')}</h3>
      <ol className="plain-list">
        <li>{words('bench.next.keep')}</li>
        <li>{words('bench.next.install')}</li>
        <li>{words('bench.next.back')}</li>
      </ol>
    </div>
  );
}

/** Installing MicroPython is only explained here, never done. */
function Installing({ open }: { open: boolean }) {
  const words = useWords();
  return (
    <details open={open} data-testid="bench-install">
      <summary>{words('bench.install')}</summary>
      <p className="notice notice-error">
        <strong>{words('bench.install.erase')}</strong>
      </p>
      <p>
        <Say
          k="bench.install.where"
          slots={{
            link: <PageLink href={MICROPYTHON.boards}>{words('bench.install.link')}</PageLink>,
            classic: <PageLink href={MICROPYTHON.classic.url}>{MICROPYTHON.classic.name}</PageLink>,
          }}
        />
      </p>
      <p>{words('bench.install.boot')}</p>
      <p>
        <Say
          k="bench.install.tutorial"
          slots={{
            link: (
              <PageLink href={MICROPYTHON.tutorial}>{words('bench.install.tutorialLink')}</PageLink>
            ),
          }}
        />
      </p>
    </details>
  );
}

function PinPicker({
  chip,
  pins,
  value,
  onChange,
  testid,
}: {
  chip: Chip | null;
  pins: readonly number[];
  value: number;
  onChange: (pin: number) => void;
  testid: string;
}) {
  const words = useWords();
  const name = (pin: number) => {
    if (pin === (chip?.light.pin ?? FIRST.light)) return words('bench.pin.light', { pin });
    if (pin === (chip?.boot ?? FIRST.boot)) return words('bench.pin.boot', { pin });
    if (chip?.inputOnly.includes(pin)) return words('bench.pin.inputOnly', { pin });
    return String(pin);
  };
  return (
    <label className="field">
      <span className="field-label">{words('bench.pin')}</span>
      <select
        className="select"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        data-testid={testid}
      >
        {pins.map((pin) => (
          <option key={pin} value={pin}>
            {name(pin)}
          </option>
        ))}
      </select>
    </label>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  testid,
}: {
  label: WordKey;
  value: T;
  options: readonly (readonly [T, WordKey])[];
  onChange: (value: T) => void;
  testid: string;
}) {
  const words = useWords();
  return (
    <label className="field">
      <span className="field-label">{words(label)}</span>
      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        data-testid={testid}
      >
        {options.map(([option, key]) => (
          <option key={option} value={option}>
            {words(key)}
          </option>
        ))}
      </select>
    </label>
  );
}

const canStart = ({ status, facts }: BenchState) => status === 'ready' && facts !== null;

/** What a run of this kind printed; the output of another card's run is not shown here. */
function Output({ state, kind }: { state: BenchState; kind: RunKind }) {
  const words = useWords();
  const mine = (state.run ?? state.last)?.kind === kind;
  return (
    <>
      <h3 className="subheading">{words('bench.output')}</h3>
      {mine && state.cut && <p className="field-hint">{words('bench.output.cut')}</p>}
      <pre className="monitor-output bench-seen" tabIndex={0} data-testid={`bench-output-${kind}`}>
        {mine && state.output !== '' ? state.output : words('bench.output.none')}
      </pre>
    </>
  );
}

/** The first thing to run shows itself on the screen: many boards have no light to switch. */
function CountCard({ bench }: { bench: Esp32BenchControls }) {
  const words = useWords();
  const { state } = bench;
  return (
    <Card id="count" title="bench.count.title">
      <p>{words('bench.count.text')}</p>
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          onClick={bench.count}
          disabled={!canStart(state)}
          data-testid="bench-count"
        >
          <Icon name="play" /> {words('bench.count')}
        </button>
      </div>
      <Output state={state} kind="count" />
      <LastRun state={state} kinds={['count']} />
    </Card>
  );
}

/** What the pin of a light read back: now while it runs, and how often it was right after it. */
function ReadBackLine({ state }: { state: BenchState }) {
  const words = useWords();
  const { run, last, back } = state;
  const now = run ?? last;
  if (!back || !now || !['on', 'off', 'blink'].includes(now.kind)) return null;
  const pin = now.pin ?? '';
  const want = back.on ? 1 : 0;
  return (
    <div role="status" data-testid="bench-back">
      <p>
        {back.value === null
          ? words('bench.back.colour')
          : run || now.kind === 'off'
            ? words(back.on ? 'bench.back.on' : 'bench.back.off', { pin, value: back.value })
            : words('bench.back.count', { pin, right: back.right, all: back.all })}
      </p>
      {back.value !== null && back.value !== want && (
        <p className="notice notice-warn">{words('bench.back.wrong', { value: want })}</p>
      )}
    </div>
  );
}

function LightCard({ bench, chip }: { bench: Esp32BenchControls; chip: Chip | null }) {
  const words = useWords();
  const { state } = bench;
  const [pin, setPin] = useState(pinToTry(state.facts) ?? FIRST.light);
  const [kind, setKind] = useState<'plain' | 'colour'>(chip?.light.colour ? 'colour' : 'plain');
  const lit = state.run !== null && ['on', 'blink'].includes(state.run.kind);
  const ready = chip !== null && (canStart(state) || (state.status === 'running' && lit));
  return (
    <Card id="light" title="bench.light.title">
      <div className="bench-fields">
        <PinPicker
          chip={chip}
          pins={chip ? lightPins(chip) : [FIRST.light]}
          value={pin}
          onChange={setPin}
          testid="bench-light-pin"
        />
        <Choice
          label="bench.light.kind"
          value={kind}
          options={[
            ['plain', 'bench.light.plain'],
            ['colour', 'bench.light.colour'],
          ]}
          onChange={setKind}
          testid="bench-light-kind"
        />
      </div>
      <p className="field-hint">
        {words(chip?.light.colour ? 'bench.light.whereColour' : 'bench.light.where', {
          pin: chip?.light.pin ?? FIRST.light,
        })}
      </p>
      <p className="field-hint">{words('bench.light.own', { pin })}</p>
      <div className="button-row">
        {(['on', 'off', 'blink'] as const).map((action) => (
          <button
            key={action}
            type="button"
            className={`button${action === 'blink' ? ' button-primary' : ''}`}
            onClick={() => bench.light(action, pin, kind === 'colour')}
            disabled={!ready}
            data-testid={`bench-light-${action}`}
          >
            {words(LIGHT_WORDS[action])}
          </button>
        ))}
      </div>
      <ReadBackLine state={state} />
      <LastRun state={state} kinds={['on', 'off', 'blink']} />
      <p>{words('bench.light.honest')}</p>
      <p className="field-hint">{words('bench.light.end')}</p>
    </Card>
  );
}

function ReadCard({ bench, chip }: { bench: Esp32BenchControls; chip: Chip | null }) {
  const words = useWords();
  const { state } = bench;
  const boot = chip?.boot ?? FIRST.boot;
  const [pin, setPin] = useState(boot);
  const [kind, setKind] = useState<ReadKind>('pull-up');
  const now =
    state.run?.kind === 'read' ? state.run : state.last?.kind === 'read' ? state.last : null;
  return (
    <Card id="read" title="bench.read.title">
      <div className="bench-fields">
        <PinPicker
          chip={chip}
          pins={chip ? readablePins(chip) : [FIRST.boot]}
          value={pin}
          onChange={setPin}
          testid="bench-read-pin"
        />
        <Choice
          label="bench.read.kind"
          value={kind}
          options={[
            ['pull-up', 'bench.read.pullUp'],
            ['digital', 'bench.read.digital'],
            ['amount', 'bench.read.amount'],
          ]}
          onChange={setKind}
          testid="bench-read-kind"
        />
      </div>
      <p className="field-hint">{words('bench.read.hint', { pin: boot })}</p>
      <div className="button-row bench-reading">
        <button
          type="button"
          className="button button-primary"
          onClick={() => bench.read(pin, kind)}
          disabled={!chip || !canStart(state)}
          data-testid="bench-read-start"
        >
          {words('bench.read')}
        </button>
        {now && state.value !== null && (
          <span data-testid="bench-value" className={state.run ? undefined : 'muted'}>
            {words('bench.read.value', { pin: now.pin ?? '' })}{' '}
            <strong className="bench-value">{state.value}</strong>
          </span>
        )}
      </div>
      <LastRun state={state} kinds={['read']} />
    </Card>
  );
}

function ProgramCard({ bench, chip }: { bench: Esp32BenchControls; chip: Chip | null }) {
  const words = useWords();
  const { state } = bench;
  // The examples switch a plain light: pin 4 where the pin to try is a colour light's.
  const light = chip && !chip.light.colour ? chip.light.pin : chip ? 4 : FIRST.light;
  const sourceOf = (id: ExampleId) =>
    EXAMPLES.find((example) => example.id === id)!.source(light, chip?.boot ?? FIRST.boot);
  const [example, setExample] = useState<ExampleId>('count');
  const [source, setSource] = useState(() => sourceOf('count'));
  return (
    <Card id="program" title="bench.program.title">
      <Choice
        label="bench.program.example"
        value={example}
        options={EXAMPLES.map(({ id }) => [id, EXAMPLE_WORDS[id]] as const)}
        onChange={(id) => {
          setExample(id);
          setSource(sourceOf(id));
        }}
        testid="bench-example"
      />
      <label className="field">
        <span className="field-label">{words('bench.program.label')}</span>
        <textarea
          className="report-text"
          value={source}
          onChange={(event) => setSource(event.target.value)}
          rows={14}
          maxLength={PROGRAM_LIMIT}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          data-testid="bench-source"
        />
      </label>
      <p className="field-hint">{words('bench.program.hint')}</p>
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          onClick={() => bench.runProgram(source)}
          disabled={!canStart(state) || source.trim() === ''}
          data-testid="bench-run"
        >
          <Icon name="play" /> {words('bench.program.run')}
        </button>
      </div>
      <Output state={state} kind="program" />
      <LastRun state={state} kinds={['program']} />
    </Card>
  );
}

function ReportCard({ bench }: { bench: Esp32BenchControls }) {
  const words = useWords();
  const [copied, setCopied] = useState<boolean | null>(null);
  return (
    <Card id="report" title="bench.report.title">
      <p className="field-hint">{words('bench.report.hint')}</p>
      <div className="button-row">
        <button
          type="button"
          className="button button-primary"
          onClick={() => void bench.copyReport().then(setCopied)}
          data-testid="bench-copy"
        >
          {words('hwtest.copy')}
        </button>
      </div>
      {copied !== null && (
        <p className={`notice ${copied ? 'notice-ok' : 'notice-warn'}`} role="status">
          {words(copied ? 'hwtest.copied' : 'hwtest.copyFailed')}
        </p>
      )}
      <textarea
        className="report-text"
        readOnly
        value={bench.supported === null ? '' : bench.report}
        rows={14}
        aria-label={words('bench.report.label')}
        data-testid="bench-report-text"
      />
    </Card>
  );
}
