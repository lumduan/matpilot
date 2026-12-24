/**
 * The bench: one board on a cable, from Connect to Disconnect, as the page /lab/esp32 shows it. It
 * keeps one state that the page draws (`subscribe`, `getState`), and does one thing at a time.
 *
 * What it promises, whatever happens:
 * - it never writes to the board's storage: every program is sent into memory, inside the guard
 *   (./guard.ts), and nothing here restarts MicroPython by itself;
 * - "the pins are off" is said only when the board said so (`PinsNow`);
 * - a pulled cable, an error, Stop and leaving the page each end in a state that says what is known.
 */
import { phrase, type Phrase } from '../i18n/phrase';
import {
  BoardPort,
  chooseBoard,
  type BoardPortLike,
  type BoardSerialLike,
  type PortInfo,
  type PortTimings,
} from './board-port';
import { lightPins, readablePins, type Chip } from './chips';
import { fits, guarded, KEEP_ALIVE, KEEP_ALIVE_MS, letGoProgram } from './guard';
import { BoardError } from './link';
import { MarkerFilter, newCode } from './markers';
import {
  chipFromBoot,
  cleanSeen,
  guessFrom,
  isBootText,
  probeProgram,
  readFacts,
  type BoardFacts,
  type Guess,
} from './probe';
import {
  COUNT_PROGRAM,
  lightProgram,
  readProgram,
  type LightAction,
  type ReadKind,
} from './programs';
import { RawRepl, type ReplTimings } from './raw-repl';

export type BenchStatus =
  /** Not connected. */
  | 'idle'
  /** The browser's list of ports is open. */
  | 'choosing'
  /** Opening, listening and asking who is there. */
  | 'connecting'
  /** MicroPython answered; a program can be sent. */
  | 'ready'
  | 'running'
  | 'stopping'
  /** Connected to something that is not MicroPython. */
  | 'other'
  /** A program did not end when it was asked to, and restarting the board did not help. */
  | 'stuck'
  /** Restarting the board, and hearing its first words. */
  | 'restarting';

/** What is known about the pins the last program used. */
export type PinsNow =
  /** It used none. */
  | 'none'
  /** The board said that it let every one go. */
  | 'off'
  /** The board was restarted, and its first words came: that switches every pin off. */
  | 'restarted'
  /** Nobody can know from here. */
  | 'unknown';

export type RunKind = 'count' | LightAction | 'read' | 'program';

export type RunEnd =
  | 'finished'
  | 'stopped'
  | 'error'
  /** The board stopped it, because it no longer heard this page. */
  | 'not-heard'
  /** The cable was pulled, or the board went away. */
  | 'lost'
  /** The board's answer could not be followed. */
  | 'garbled'
  /** It went on after Stop, and the board was restarted. */
  | 'stuck';

export interface RunRecord {
  readonly kind: RunKind;
  /** The pin of a light or a reading; null for the count and a program. */
  readonly pin: number | null;
  readonly end: RunEnd;
  readonly pins: PinsNow;
  /** MicroPython's own words for an error in the program, '' otherwise. */
  readonly error: string;
  /** How long it ran, ms. */
  readonly ms: number;
}

/** What a board without MicroPython showed. */
export interface OtherBoard {
  readonly guess: Guess;
  /** The chip its first words name, or null. */
  readonly chip: string | null;
  /** What it sent, cleaned for reading. */
  readonly seen: string;
  /** MicroPython's relative that answered (CircuitPython), or null. */
  readonly relative: string | null;
  /** Whether the board was restarted to hear its first words. */
  readonly restarted: boolean;
}

/** A pin read back after it was switched. */
export interface ReadBack {
  readonly on: boolean;
  /** What the pin read, or null for a colour light, which cannot be read back. */
  readonly value: number | null;
  /** How many switches of this run read back right, and how many there were. */
  readonly right: number;
  readonly all: number;
}

export interface BenchState {
  readonly status: BenchStatus;
  readonly port: PortInfo | null;
  readonly facts: BoardFacts | null;
  readonly other: OtherBoard | null;
  /** Whether the board restarted as the port opened (its first words came); null: not known yet. */
  readonly restartedOnOpen: boolean | null;
  /** The board's own program was running, and connecting stopped it. */
  readonly interrupted: boolean;
  /** What is running now. */
  readonly run: { readonly kind: RunKind; readonly pin: number | null } | null;
  /** Everything the last program printed, the last of it when it is long. */
  readonly output: string;
  readonly cut: boolean;
  /** The last reading of a pin. */
  readonly value: number | null;
  /** The last switch of a light's pin, read back. */
  readonly back: ReadBack | null;
  readonly last: RunRecord | null;
  readonly problem: Phrase | null;
  /** The cable went away while connected. */
  readonly lost: boolean;
}

export const INITIAL_BENCH_STATE: BenchState = {
  status: 'idle',
  port: null,
  facts: null,
  other: null,
  restartedOnOpen: null,
  interrupted: false,
  run: null,
  output: '',
  cut: false,
  value: null,
  back: null,
  last: null,
  problem: null,
  lost: false,
};

/** One line of what happened, for the report (./report.ts). Never what a board's program printed. */
export interface BenchEvent {
  /** Seconds since the page opened. */
  readonly at: number;
  readonly what: string;
}

export interface BenchTimings {
  /** After opening, how long the board must be quiet before it is asked anything, ms. */
  readonly quietMs: number;
  /** And at most how long that may take, ms. */
  readonly listenMs: number;
  /** How long a restarted board is listened to, ms. */
  readonly bootMs: number;
  /** How often the page tells the board it is still there, ms. */
  readonly keepAliveMs: number;
  /** The longest that a program of the page's own may take, ms. */
  readonly ownMs: number;
  readonly repl: Partial<ReplTimings>;
  readonly port: Partial<PortTimings>;
}

export const BENCH_TIMINGS: BenchTimings = {
  quietMs: 600,
  listenMs: 3000,
  bootMs: 3000,
  keepAliveMs: KEEP_ALIVE_MS,
  ownMs: 5000,
  repl: {},
  port: {},
};

/** The most of a program's output that is kept, in characters. */
export const OUTPUT_LIMIT = 20_000;
const EVENT_LIMIT = 200;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const PROBLEMS: Readonly<Record<BoardError['code'], Phrase>> = {
  cancelled: phrase('bench.problem.cancelled'),
  blocked: phrase('bench.problem.blocked'),
  'cannot-open': phrase('bench.problem.cannotOpen'),
  lost: phrase('bench.problem.lost'),
  silent: phrase('bench.problem.garbled'),
  garbled: phrase('bench.problem.garbled'),
  'too-long': phrase('bench.problem.tooLong'),
};

export class Bench {
  readonly #timings: BenchTimings;
  readonly #random: () => number;
  readonly #now: () => number;
  readonly #started: number;
  #state = INITIAL_BENCH_STATE;
  readonly #listeners = new Set<() => void>();
  #events: BenchEvent[] = [];
  #port: BoardPort | null = null;
  #repl: RawRepl | null = null;
  /** What the board sent while nobody was reading it: its own first words, for `other`. */
  #heard = '';
  #lastHeard = 0;
  #stopAsked = false;
  /** The run that is going on, or the last one. */
  #going: Promise<void> = Promise.resolve();
  /** When the last run began. */
  #began = 0;
  /** Set by `disconnect`, `leave` and a lost cable: whatever was going on must not go on. */
  #ended = false;
  /** The page is told of new output in a moment. */
  #telling: ReturnType<typeof setTimeout> | null = null;

  constructor(
    options: {
      readonly timings?: Partial<BenchTimings>;
      readonly random?: () => number;
      readonly now?: () => number;
    } = {},
  ) {
    this.#timings = { ...BENCH_TIMINGS, ...options.timings };
    this.#random = options.random ?? Math.random;
    this.#now = options.now ?? Date.now;
    this.#started = this.#now();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  readonly getState = (): BenchState => this.#state;
  get events(): readonly BenchEvent[] {
    return this.#events;
  }

  /** Asks for a port and finds out what is on it. Call it from a click. */
  async connect(serial: BoardSerialLike, every = false): Promise<void> {
    if (this.#state.status !== 'idle') return;
    this.#ended = false;
    this.#set({ ...INITIAL_BENCH_STATE, status: 'choosing', last: this.#state.last });
    let chosen: BoardPortLike;
    try {
      chosen = await chooseBoard(serial, every);
    } catch (error) {
      this.#fail(error);
      return;
    }
    if (this.#ended) return;
    const port = new BoardPort(chosen, this.#timings.port);
    this.#set({ status: 'connecting', port: port.info });
    this.#log(`port chosen: ${describePort(port.info)}`);
    this.#port = port;
    this.#heard = '';
    port.onBytes((bytes) => {
      this.#heard = (this.#heard + new TextDecoder().decode(bytes)).slice(-8000);
      this.#lastHeard = this.#now();
    });
    port.onLost(() => this.#onLost());
    let restarted = false;
    try {
      await port.open();
      this.#log(`port open${port.signals ? '' : ' (it has no control lines)'}`);
      // The board may have restarted as the port opened: let it say its first words.
      await this.#listen(this.#timings.quietMs, this.#timings.listenMs);
      const heard = this.#heard;
      const restartedOnOpen = isBootText(heard);
      this.#set({ restartedOnOpen });
      this.#log(
        restartedOnOpen
          ? 'the board restarted as the port opened'
          : `no restart seen as the port opened (${heard.length} characters came)`,
      );
      try {
        await this.#ask();
      } catch (error) {
        if (!(error instanceof BoardError) || error.code !== 'silent' || heard !== '') throw error;
        // Not one byte. Restarted once, a board says at least its chip's first words; and one whose
        // lines are wired straight to the chip was held in reset until now.
        restarted = true;
        this.#log('not one byte came; restarted by its reset line, both lines off after it');
        await port.restart(true);
        await this.#listen(this.#timings.bootMs, this.#timings.bootMs);
        await this.#ask();
      }
    } catch (error) {
      this.#notMicroPython(error, restarted);
    }
  }

  /** Restarts the board and reads its first words; asks again whether MicroPython is there. */
  async restart(): Promise<void> {
    const { status } = this.#state;
    const port = this.#port;
    if (!port || (status !== 'other' && status !== 'stuck')) return;
    this.#repl?.dispose();
    this.#repl = null;
    const stuck = status === 'stuck';
    this.#set({ status: 'restarting', problem: null });
    this.#log('a restart was asked for on its reset line');
    this.#heard = '';
    await port.restart();
    if (!port.signals) this.#log('it has no reset line that the page can use');
    await this.#listen(this.#timings.bootMs, this.#timings.bootMs);
    if (this.#ended) return;
    const words = this.#heard;
    const booted = isBootText(words);
    if (!booted) this.#log('its first words were not heard after the restart');
    const { last } = this.#state;
    if (stuck && booted && last) this.#set({ last: { ...last, pins: 'restarted' } });
    try {
      const pins = await this.#ask(stuck && !booted);
      if (stuck && !booted && last) this.#set({ last: { ...last, pins } });
    } catch (error) {
      if (stuck && !booted && !this.#ended && error instanceof BoardError) {
        this.#set({ status: 'stuck' });
      } else this.#notMicroPython(error, true, words);
    }
  }

  /** The first thing to run: the board says its name and counts, on the screen. */
  count(): Promise<void> {
    return this.#run('count', null, () => COUNT_PROGRAM);
  }

  /**
   * On, Off and Blink. One takes over from another: what runs is stopped first, which switches its
   * pin off. Off is a program of its own all the same, so that the pin is read back.
   */
  async light(action: LightAction, pin: number, colour: boolean): Promise<void> {
    const { run } = this.#state;
    if (run && ['on', 'off', 'blink'].includes(run.kind)) {
      await this.stop();
      await this.#going;
    }
    await this.#run(action, pin, (code) => lightProgram(action, pin, colour, code));
  }

  read(pin: number, kind: ReadKind): Promise<void> {
    return this.#run('read', pin, (code) => readProgram(pin, kind, code));
  }

  runProgram(source: string): Promise<void> {
    if (!fits(source)) {
      this.#set({ problem: PROBLEMS['too-long'] });
      return Promise.resolve();
    }
    return this.#run('program', null, () => source);
  }

  /**
   * Stops what runs: Ctrl-C, again if it goes on, and then the board's reset line. When even that
   * does not help, the state says so.
   */
  async stop(): Promise<void> {
    if (this.#state.status !== 'running' || !this.#repl) return;
    this.#stopAsked = true;
    this.#set({ status: 'stopping' });
    this.#log('Stop pressed');
    let ended: boolean;
    try {
      ended = await this.#repl.stop();
    } catch {
      return; // The cable went: #onLost says it.
    }
    if (ended || this.#ended || this.getState().status !== 'stopping') return;
    this.#log('it did not stop');
    this.#set({ status: 'stuck', last: this.#record('stuck', 'unknown', ''), run: null });
    await this.restart();
  }

  /** Stops what runs, lets the board go back to its own prompt, and closes the port. */
  async disconnect(): Promise<void> {
    const { status } = this.#state;
    if (status === 'idle' || status === 'choosing') return;
    if (status === 'running') await this.stop();
    if (this.#ended) return;
    const stuck = this.#state.status === 'stuck' || this.#state.status === 'stopping';
    if ((this.#state.facts ?? this.#state.other?.relative) && !stuck) {
      await this.#repl?.leave().catch(() => undefined);
    }
    this.#ended = true;
    this.#repl?.dispose();
    this.#repl = null;
    await this.#port?.close();
    this.#port = null;
    this.#log('disconnected');
    this.#set({
      ...INITIAL_BENCH_STATE,
      last: this.#state.last,
    });
  }

  /**
   * The page is going away: there is no time to wait for an answer, so Ctrl-C is sent and the port
   * closed. If the Ctrl-C does not get there, the guard on the board stops the program when it no
   * longer hears the page.
   */
  leave(): void {
    if (this.#ended || !this.#port) return;
    this.#ended = true;
    const port = this.#port;
    this.#port = null;
    const running = this.#repl?.running === true;
    this.#repl?.dispose();
    this.#repl = null;
    const last = running ? port.write(Uint8Array.of(0x03)).catch(() => undefined) : null;
    void Promise.resolve(last).then(() => port.close());
    this.#set({ ...INITIAL_BENCH_STATE, last: this.#state.last });
  }

  // ------------------------------------------------------------------------------------------

  /**
   * Enters the raw REPL and asks MicroPython about itself. Throws when it is not there. `clean` lets
   * every pin go before anything else may run.
   */
  async #ask(clean = false): Promise<PinsNow> {
    const port = this.#port;
    if (!port) throw new BoardError('lost', 'The port is closed.');
    this.#repl?.dispose();
    const repl = new RawRepl(port, this.#timings.repl);
    this.#repl = repl;
    const { interrupted } = await repl.enter();
    const facts = readFacts(await this.#own(repl, probeProgram));
    if (!facts) throw new BoardError('garbled', 'The board did not say what it is.', this.#heard);
    this.#log(
      `${facts.name} ${facts.version}, "${facts.machine}", ${facts.free ?? '?'} bytes free` +
        (interrupted ? '; its own program was running and was stopped' : ''),
    );
    if (facts.name !== 'micropython') {
      this.#set({
        status: 'other',
        facts: null,
        other: {
          guess: 'other-program',
          chip: null,
          seen: `${facts.name} ${facts.version}; ${facts.machine}`,
          relative: facts.name,
          restarted: false,
        },
      });
      return 'unknown';
    }
    const pins = clean ? await this.#letGo(facts.chip, null) : 'none';
    this.#set({
      status: 'ready',
      facts,
      other: null,
      interrupted: interrupted || this.#state.interrupted,
      run: null,
      problem: null,
    });
    return pins;
  }

  /** Runs a program of the page's own, a short one, and gives its marked lines. */
  async #own(repl: RawRepl, program: (code: string) => string): Promise<readonly string[]> {
    const code = newCode(this.#random);
    let said = '';
    const late = async () => {
      await pause(this.#timings.ownMs);
      throw new BoardError('garbled', 'The board stopped answering.', this.#heard);
    };
    await Promise.race([repl.run(program(code), { onOutput: (text) => (said += text) }), late()]);
    return new MarkerFilter(code).push(said).marked;
  }

  /** Connected, and no MicroPython: say what was seen. A port that failed is closed instead. */
  #notMicroPython(error: unknown, restarted: boolean, words?: string): void {
    if (this.#ended) return;
    if (!(error instanceof BoardError) || !['silent', 'garbled'].includes(error.code)) {
      const port = this.#port;
      this.#port = null;
      this.#ended = true;
      void port?.close();
      this.#fail(error);
      return;
    }
    const seen = words && words.trim() !== '' ? words : this.#heard;
    const guess = guessFrom(seen);
    this.#log(
      `no MicroPython: ${guess}${this.#port?.noise ? ', with bytes it could not read' : ''}`,
    );
    this.#set({
      status: 'other',
      facts: null,
      run: null,
      other: {
        guess: guess === 'silent' && this.#port?.noise ? 'unreadable' : guess,
        chip: chipFromBoot(seen),
        seen: cleanSeen(seen),
        relative: null,
        restarted,
      },
    });
  }

  #run(kind: RunKind, pin: number | null, program: (code: string) => string): Promise<void> {
    if (this.#state.status !== 'ready') return Promise.resolve();
    this.#going = this.#send(kind, pin, program);
    return this.#going;
  }

  async #send(kind: RunKind, pin: number | null, program: (code: string) => string): Promise<void> {
    const repl = this.#repl;
    const { facts } = this.#state;
    if (!repl || !facts) return;
    const code = newCode(this.#random);
    const source = guarded(program(code), { code, refused: facts.chip?.refused ?? null });
    const filter = new MarkerFilter(code);
    let off: string | null = null;
    this.#stopAsked = false;
    this.#set({
      status: 'running',
      run: { kind, pin },
      output: '',
      cut: false,
      value: null,
      back: null,
      last: null,
      problem: null,
    });
    const what = pin === null ? kind : `${kind}, pin ${pin}`;
    this.#log(`run: ${what}`);
    this.#began = this.#now();
    const hear = (piece: string) => {
      const { text, marked } = filter.push(piece);
      for (const words of marked) {
        if (words.startsWith('off ')) off = words;
        else if (words.startsWith('value ')) this.#set({ value: Number(words.slice(6)) });
        else if (words.startsWith('back ')) this.#set({ back: this.#readBack(words) });
      }
      this.#print(text);
    };
    let alive: ReturnType<typeof setInterval> | null = null;
    const done = (end: RunEnd, error: string, pins: PinsNow) => {
      const last: RunRecord = { kind, pin, end, pins, error, ms: this.#now() - this.#began };
      const { back } = this.#state;
      const read =
        back && back.value !== null ? `, read back right ${back.right} of ${back.all}` : '';
      this.#log(
        `ended: ${what}, ${end}, pins ${last.pins}${read}${error && `, ${lastLine(error)}`}`,
      );
      return last;
    };
    try {
      const error = await repl.run(source, {
        onOutput: hear,
        onStart: () => {
          alive = setInterval(
            () => void this.#port?.write(bytes(KEEP_ALIVE)).catch(() => undefined),
            this.#timings.keepAliveMs,
          );
        },
      });
      this.#print(filter.flush());
      const why = /^off (\w+)/.exec(off ?? '')?.[1];
      const end: RunEnd =
        error !== ''
          ? this.#stopAsked && error.includes('KeyboardInterrupt')
            ? 'stopped'
            : 'error'
          : why === 'gone'
            ? 'not-heard'
            : why === 'stop' || this.#stopAsked
              ? 'stopped'
              : 'finished';
      if (alive !== null) clearInterval(alive);
      this.#set({ status: 'stopping' }); // Nothing is left to stop, and nothing may start yet.
      const pins = await this.#letGo(facts.chip, off);
      const last = done(end, end === 'error' ? tidyError(error) : '', pins);
      if (!this.#ended) this.#set({ status: 'ready', run: null, last });
    } catch (error) {
      if (this.#ended) return;
      if (error instanceof BoardError && error.code === 'lost') return; // #onLost says it.
      // The program may still be going: stop it, and ask the board again.
      if (alive !== null) clearInterval(alive);
      this.#set({ status: 'connecting', run: null });
      try {
        const pins = await this.#ask(true);
        this.#set({ last: done('garbled', '', pins) });
      } catch (again) {
        this.#set({ last: done('garbled', '', 'unknown') });
        this.#notMicroPython(again, false);
      }
    } finally {
      if (alive !== null) clearInterval(alive);
    }
  }

  /**
   * After every end the pins are let go once more, by a program of the page's own: the pins the
   * guard named, or every pin of the chip when its last line did not come.
   */
  async #letGo(chip: Chip | null, off: string | null): Promise<PinsNow> {
    if (!chip || !this.#repl) return 'none'; // Without a known chip the guard gives no pins.
    const pins = pinsNamed(off) ?? readablePins(chip);
    if (pins.length === 0) return 'none';
    const [answer] = await this.#own(this.#repl, (code) => letGoProgram(code, pins));
    const guardFailed = off !== null && !off.endsWith(' 0');
    return answer === `off ${pins.length} 0` && !guardFailed ? 'off' : 'unknown';
  }

  /** The line `back <switched to> <read>` of a light's program. */
  #readBack(words: string): ReadBack {
    const [, to, read] = words.split(' ');
    const { right, all } = this.#state.back ?? { right: 0, all: 0 };
    return {
      on: to === '1',
      value: read === '-' ? null : Number(read),
      right: right + (read === to ? 1 : 0),
      all: all + 1,
    };
  }

  /** The cable was pulled, or the board went away by itself. */
  #onLost(): void {
    if (this.#ended) return;
    this.#ended = true;
    const { run, status } = this.#state;
    const running = run !== null && ['running', 'stopping', 'stuck'].includes(status);
    this.#log(running ? 'cable or board gone while a program ran' : 'cable or board gone');
    const last = running ? this.#record('lost', 'unknown', '') : this.#state.last;
    this.#repl?.dispose();
    this.#repl = null;
    this.#port = null;
    this.#set({ ...INITIAL_BENCH_STATE, output: this.#state.output, last, lost: true });
  }

  #record(end: RunEnd, pins: PinsNow, error: string): RunRecord {
    const { run } = this.#state;
    return {
      kind: run?.kind ?? 'program',
      pin: run?.pin ?? null,
      end,
      pins,
      error,
      ms: this.#now() - this.#began,
    };
  }

  /** Waits until the board has been quiet for `quiet` ms, at most `most` ms. */
  async #listen(quiet: number, most: number): Promise<void> {
    const from = this.#now();
    this.#lastHeard = from;
    while (!this.#ended) {
      const now = this.#now();
      if (now - this.#lastHeard >= quiet || now - from >= most) return;
      await pause(Math.min(20, quiet));
    }
    throw new BoardError('lost', 'The board is no longer connected.');
  }

  #print(text: string): void {
    if (text === '') return;
    const all = this.#state.output + text;
    const cut = all.length > OUTPUT_LIMIT;
    this.#state = {
      ...this.#state,
      output: cut ? all.slice(-OUTPUT_LIMIT) : all,
      cut: cut || this.#state.cut,
    };
    // A program can print faster than a page should draw.
    this.#telling ??= setTimeout(() => this.#tell(), 50);
  }

  #fail(error: unknown): void {
    const code = error instanceof BoardError ? error.code : 'garbled';
    this.#log(`could not connect: ${code}`);
    this.#set({ ...INITIAL_BENCH_STATE, last: this.#state.last, problem: PROBLEMS[code] });
  }

  #log(what: string): void {
    const at = Math.round((this.#now() - this.#started) / 100) / 10;
    this.#events = [...this.#events, { at, what }].slice(-EVENT_LIMIT);
  }

  #set(change: Partial<BenchState>): void {
    this.#state = { ...this.#state, ...change };
    this.#tell();
  }

  #tell(): void {
    if (this.#telling !== null) clearTimeout(this.#telling);
    this.#telling = null;
    for (const listener of [...this.#listeners]) listener();
  }
}

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The pins in the guard's last line, `off <why> <pins, or -> <how many it could not let go>`. */
export function pinsNamed(off: string | null): number[] | null {
  const words = /^off \w+ (-|\d+(?:,\d+)*) \d+$/.exec(off ?? '')?.[1];
  if (words === undefined) return null;
  return words === '-' ? [] : words.split(',').map(Number);
}

/** An error without the guard's own lines in it: the person's program is `<string>`. */
export const tidyError = (error: string): string =>
  error
    .split('\n')
    .filter((line) => !line.includes('File "<stdin>"'))
    .join('\n')
    .replaceAll('File "<string>", ', '')
    .trim();

const lastLine = (error: string): string => error.trim().split('\n').at(-1) ?? '';

const hex = (value: number): string => value.toString(16).padStart(4, '0');

/** The port in words: the maker of its USB chip and the kind's numbers, never a serial number. */
export function describePort({ vendorId, productId, maker }: PortInfo): string {
  if (vendorId === null) return 'a port with no USB numbers';
  return `${maker ?? 'an unknown USB chip'} (${hex(vendorId)}:${hex(productId ?? 0)})`;
}

/** The pin the page starts with for a light, when the chip is known. */
export const pinToTry = (facts: BoardFacts | null): number | null =>
  facts?.chip && lightPins(facts.chip).includes(facts.chip.light.pin) ? facts.chip.light.pin : null;
