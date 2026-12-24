/**
 * A pretend board on a pretend cable, for the unit tests only. Its REPL follows MicroPython's
 * shared/runtime/pyexec.c (the friendly and raw REPL #L552-L681, raw-paste mode #L200-L325, the end
 * marks #L143-L224; the permalinks are in ./raw-repl.ts), and its two control lines do what the
 * reset circuit of an ESP32 board does (./board-port.ts). What a program does is the test's to say,
 * or real MicroPython's (./real-micropython.test.ts).
 */
import type { BoardPortLike, BoardSerialLike } from './board-port';

/** What a running program can do. */
export interface ProgramIo {
  print(text: string): void;
  /** Waits; throws `KeyboardInterrupt` as soon as Ctrl-C arrives. */
  sleep(ms: number): Promise<void>;
  /** Bytes sent to the program while it runs (not Ctrl-C). */
  readonly typed: string[];
}

export class KeyboardInterrupt extends Error {}

/** Runs a program; resolves its error text ('' when it ended well). */
export type Engine = (source: string, io: ProgramIo) => Promise<string>;

export interface FakeOptions {
  /** 'micropython', or what a board without it does with each byte it gets. */
  readonly kind?: 'micropython' | 'other';
  readonly engine?: Engine;
  /** What it prints each time it starts. */
  readonly bootText?: string;
  /** 'paste' (v1.13 on), 'refused' (`R\x00`) or 'old' (the greeting again). */
  readonly rawPaste?: 'paste' | 'refused' | 'old';
  /** Half of the board's input buffer. */
  readonly window?: number;
  /** A program of the board's own is running when the cable is opened. */
  readonly busy?: boolean;
  /** The cable is pulled when it has received so many bytes. */
  readonly unplugAfter?: number;
  /** Ctrl-C never stops anything. */
  readonly deaf?: boolean;
  /** So many Ctrl-C land inside a callback, which prints them and goes on. */
  readonly swallowed?: number;
  /** USB in the chip: no reset circuit, and nothing is sent while DTR is off. */
  readonly nativeUsb?: boolean;
  /** Its lines are wired straight to the chip: both on keeps it in reset. */
  readonly straightWires?: boolean;
  readonly info?: { usbVendorId?: number; usbProductId?: number };
}

const GREETING = 'raw REPL; CTRL-B to exit\r\n>';
const FRIENDLY = 'MicroPython v1.29.0 on 2026-08-24; Generic ESP32 module with ESP32\r\n>>> ';

type Mode = 'friendly' | 'raw' | 'paste' | 'running' | 'boot-loader' | 'reset';

export class FakeBoard implements BoardPortLike {
  readable: ReadableStream<Uint8Array> | null = null;
  writable: WritableStream<Uint8Array> | null = null;
  readonly #options: Required<Omit<FakeOptions, 'info'>> & Pick<FakeOptions, 'info'>;
  #controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  #open = false;
  #plugged = true;
  readonly #disconnect = new Set<() => void>();
  #mode: Mode = 'friendly';
  #line = '';
  #paste: { source: string; remain: number } | null = null;
  #interrupt: (() => void) | null = null;
  #interrupted = false;
  readonly #typed: string[] = [];
  #dtr = false;
  #rts = false;

  /** Every program that ran, in order. */
  readonly programs: string[] = [];
  /** Everything received, one character per byte. */
  received = '';
  /** Every change of the lines, such as 'DTR on'. */
  readonly signals: string[] = [];
  resets = 0;
  /** Every Ctrl-C that came while a program ran. */
  interrupts = 0;
  #swallowed = 0;
  bootLoaders = 0;
  /** MicroPython restarted by Ctrl-D on an empty line: the client must never cause one. */
  softResets = 0;
  opened = 0;
  closed = 0;

  constructor(options: FakeOptions = {}) {
    this.#options = {
      kind: 'micropython',
      engine: () => Promise.resolve(''),
      bootText: '',
      rawPaste: 'paste',
      window: 128,
      busy: false,
      unplugAfter: Infinity,
      deaf: false,
      swallowed: 0,
      nativeUsb: false,
      straightWires: false,
      ...options,
    };
    if (options.busy) this.#mode = 'running';
  }

  /** The browser's Web Serial, whose list has this board in it. */
  get serial(): BoardSerialLike {
    return { requestPort: () => Promise.resolve(this) };
  }

  getInfo(): { usbVendorId?: number; usbProductId?: number } {
    return this.#options.info ?? { usbVendorId: 0x10c4, usbProductId: 0xea60 };
  }

  addEventListener(_type: 'disconnect', listener: () => void): void {
    this.#disconnect.add(listener);
  }
  removeEventListener(_type: 'disconnect', listener: () => void): void {
    this.#disconnect.delete(listener);
  }

  open(options: { baudRate: number }): Promise<void> {
    if (!this.#plugged) return Promise.reject(new DOMException('No device', 'NetworkError'));
    if (options.baudRate !== 115200) throw new Error('The wrong speed');
    this.#open = true;
    this.opened += 1;
    this.#stream();
    this.writable = new WritableStream({
      write: (chunk) => {
        if (!this.#plugged) throw new DOMException('Gone', 'NetworkError');
        for (const byte of chunk) this.#byte(String.fromCharCode(byte));
      },
    });
    // The operating system turns both lines on.
    this.#lines(true, true);
    return Promise.resolve();
  }

  close(): Promise<void> {
    if (this.readable?.locked || this.writable?.locked) {
      return Promise.reject(new TypeError('The streams are locked'));
    }
    this.#open = false;
    this.closed += 1;
    this.readable = null;
    this.writable = null;
    return Promise.resolve();
  }

  setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void> {
    if (!this.#open || !this.#plugged) return Promise.reject(new DOMException('', 'NetworkError'));
    const { dataTerminalReady: dtr, requestToSend: rts } = signals;
    if (dtr !== undefined) this.signals.push(`DTR ${dtr ? 'on' : 'off'}`);
    if (rts !== undefined) this.signals.push(`RTS ${rts ? 'on' : 'off'}`);
    this.#lines(dtr ?? this.#dtr, rts ?? this.#rts);
    return Promise.resolve();
  }

  /** The cable is pulled. */
  unplug(): void {
    this.#plugged = false;
    const controller = this.#controller;
    this.#controller = null;
    this.readable = null;
    controller?.error(new DOMException('The device has been lost.', 'NetworkError'));
    for (const listener of [...this.#disconnect]) listener();
  }

  /** A read error the port gets over: a byte at another speed. */
  noise(): void {
    const controller = this.#controller;
    this.#stream();
    controller?.error(new DOMException('Framing error', 'FramingError'));
  }

  /** The board sends something. */
  send(text: string): void {
    if (this.#mode === 'reset' || !this.#controller) return;
    if (this.#options.nativeUsb && !this.#dtr) return;
    this.#controller.enqueue(Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff));
  }

  get mode(): Mode {
    return this.#mode;
  }

  #stream(): void {
    this.readable = new ReadableStream({ start: (controller) => (this.#controller = controller) });
  }

  #lines(dtr: boolean, rts: boolean): void {
    const before = { dtr: this.#dtr, rts: this.#rts };
    this.#dtr = dtr;
    this.#rts = rts;
    const { nativeUsb, straightWires } = this.#options;
    if (nativeUsb) {
      if (dtr && !rts && before.rts && !before.dtr) this.#startBootLoader();
      return;
    }
    const held = straightWires ? rts : rts && !dtr;
    if (held) {
      // What ran is gone with the chip's memory.
      this.#mode = 'reset';
      this.#interrupted = true;
      this.#interrupt?.();
      return;
    }
    if (this.#mode !== 'reset') return;
    this.resets += 1;
    const bootPinLow = straightWires ? dtr : dtr && !rts;
    if (bootPinLow) this.#startBootLoader();
    else {
      this.#mode = this.#options.busy ? 'running' : 'friendly';
      this.#line = '';
      this.send(this.#options.bootText);
      if (this.#options.kind === 'micropython' && !this.#options.busy) this.send(FRIENDLY);
    }
  }

  #startBootLoader(): void {
    this.bootLoaders += 1;
    this.#mode = 'boot-loader';
    this.send('waiting for download\r\n');
  }

  #byte(char: string): void {
    this.received += char;
    if (this.received.length === this.#options.unplugAfter) this.unplug();
    if (this.#options.kind === 'other' || this.#mode === 'boot-loader' || this.#mode === 'reset') {
      return;
    }
    if (this.#mode === 'running') this.#whileRunning(char);
    else if (this.#mode === 'paste') this.#pasted(char);
    else if (this.#mode === 'raw') this.#raw(char);
    else this.#friendly(char);
  }

  #whileRunning(char: string): void {
    if (char !== '\x03') {
      this.#typed.push(char);
      return;
    }
    this.interrupts += 1;
    if (this.#options.deaf) return;
    if (this.#swallowed < this.#options.swallowed) {
      this.#swallowed += 1;
      this.send(
        'Traceback (most recent call last):\r\n  File "<stdin>", line 7, in work\r\nKeyboardInterrupt: \r\n',
      );
      return;
    }
    if (this.#interrupt) {
      this.#interrupted = true;
      this.#interrupt();
      return;
    }
    if (!this.#options.busy) return;
    // Its own program, started by the board and not by the page.
    this.send('Traceback (most recent call last):\r\nKeyboardInterrupt: \r\n');
    this.#mode = 'friendly';
    this.send(FRIENDLY);
  }

  #friendly(char: string): void {
    if (char === '\x01') {
      this.#mode = 'raw';
      this.#line = '';
      this.send(`\r\n${GREETING}`);
    } else if (char === '\x04') {
      this.softResets += 1;
    } else if (char === '\r' || char === '\x03') {
      this.send('\r\n>>> ');
    }
  }

  #raw(char: string): void {
    if (char === '\x01') {
      if (this.#line === '\x05A') {
        this.#line = '';
        if (this.#options.rawPaste === 'paste') {
          const { window } = this.#options;
          this.send(`R\x01${String.fromCharCode(window & 0xff, window >> 8)}\x01`);
          this.#mode = 'paste';
          this.#paste = { source: '', remain: window };
          return;
        }
        if (this.#options.rawPaste === 'refused') {
          this.send('R\x00');
          return;
        }
      }
      this.#line = '';
      this.send(GREETING);
    } else if (char === '\x02') {
      this.#mode = 'friendly';
      this.send(`\r\n${FRIENDLY}`);
    } else if (char === '\x03') {
      this.#line = '';
    } else if (char === '\x04') {
      if (this.#line === '') {
        this.softResets += 1;
        return;
      }
      const source = this.#line;
      this.#line = '';
      this.send('OK');
      void this.#run(source);
    } else {
      this.#line += char;
    }
  }

  #pasted(char: string): void {
    const paste = this.#paste!;
    if (char === '\x04') {
      this.#paste = null;
      this.send('\x04');
      void this.#run(paste.source);
      return;
    }
    if (char === '\x03') throw new Error('Ctrl-C in the middle of a program');
    paste.source += char;
    paste.remain -= 1;
    if (paste.remain < -this.#options.window) throw new Error('More than the board has room for');
    if (paste.remain === 0) {
      paste.remain = this.#options.window;
      this.send('\x01');
    }
  }

  async #run(source: string): Promise<void> {
    this.programs.push(source);
    this.#mode = 'running';
    this.#interrupted = false;
    this.#typed.length = 0;
    const reset = this.resets;
    let stop: () => void = () => undefined;
    const stopped = new Promise<void>((resolve) => (stop = resolve));
    this.#interrupt = stop;
    const io: ProgramIo = {
      typed: this.#typed,
      print: (text) => this.#say(text),
      sleep: async (ms) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([stopped, new Promise((resolve) => (timer = setTimeout(resolve, ms)))]);
        clearTimeout(timer);
        if (this.#interrupted) {
          this.#interrupted = false;
          throw new KeyboardInterrupt();
        }
      },
    };
    let error = '';
    try {
      error = await this.#options.engine(source, io);
    } catch (thrown) {
      if (!(thrown instanceof KeyboardInterrupt)) throw thrown;
      error = 'Traceback (most recent call last):\nKeyboardInterrupt: \n';
    }
    if (this.mode === 'reset' || this.resets !== reset) return; // It was restarted meanwhile.
    this.#interrupt = null;
    this.#mode = 'raw';
    this.send('\x04');
    this.#say(error);
    this.send('\x04>');
  }

  /** Text from Python: UTF-8, each new line with a `\r` in front. */
  #say(text: string): void {
    const bytes = new TextEncoder().encode(text.replaceAll('\n', '\r\n'));
    this.send(String.fromCharCode(...bytes));
  }
}
