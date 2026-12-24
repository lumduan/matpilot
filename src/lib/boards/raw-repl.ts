/**
 * A client for MicroPython's raw REPL, the way tools talk to a MicroPython board: interrupt what
 * runs, enter the raw REPL, send a program, hear its output and its error apart, stop it, leave.
 * Written from MicroPython's documentation and source, not ported. Permalinks are to v1.29.0,
 * commit 0fd6c573ea815774668bbb16b8e197c8822368b2; `MP` below stands for
 * https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2
 *
 * The keys (MP/docs/reference/repl.rst#L204-L240):
 * - Ctrl-A (0x01) enters the raw REPL, which answers `raw REPL; CTRL-B to exit\r\n>`;
 * - Ctrl-B (0x02) leaves it, back to the friendly `>>>`;
 * - Ctrl-C (0x03) stops a running program with KeyboardInterrupt
 *   (MP/shared/runtime/pyexec.c#L127-L139); in the raw REPL, with nothing running, it empties the
 *   line typed so far (MP/shared/runtime/pyexec.c#L586-L588);
 * - Ctrl-D (0x04) ends the program sent and runs it. **On an empty line it restarts MicroPython
 *   instead**, which runs the board's own boot.py again (its main.py only from the friendly REPL:
 *   MP/ports/esp32/main.c#L139-L183), so this client never sends it on an empty line.
 *
 * Raw-paste mode (MP/docs/reference/repl.rst#L242-L307): sending `\x05A\x01` asks for it.
 * `R\x01` is yes, followed by the window's size (16 bits, little-endian): how many bytes may be
 * sent before the board says, with `\x01`, that it can take one more window. `R\x00` is "known, but
 * not here", and an old MicroPython answers with its raw REPL greeting again, which starts with
 * `ra`; both then take the program the older way, 256 bytes at a time with a pause between them, as
 * MicroPython's own mpremote does (MP/tools/mpremote/mpremote/transport_serial.py#L269-L308).
 * `\x04` from the board while the program is being sent means it will take no more: the sender
 * answers `\x04`. After the program the sender sends `\x04`; the board answers `\x04`, then the
 * program's output, `\x04`, its error, `\x04` and `>`.
 *
 * What a run's output may hold is anything a program prints, so a program that prints the
 * character 4 ends its own output early: `run` then finds something other than `>` at the end and
 * throws 'garbled', and the caller asks the board again (`enter`).
 */
import { BoardError, type ByteLink } from './link';

const CTRL_A = '\x01';
const CTRL_B = '\x02';
const CTRL_C = '\x03';
const CTRL_D = '\x04';

const GREETING = 'raw REPL; CTRL-B to exit\r\n>';
/** What KeyboardInterrupt prints when a program that ran in the friendly REPL is stopped. */
const INTERRUPTED = 'KeyboardInterrupt';
/**
 * What a Ctrl-C that landed inside a callback prints: a traceback whose last place is a function.
 * It comes as the program's own output; the program's own end comes after it.
 */
const SWALLOWED = /, in (?!<module>)\S+\nKeyboardInterrupt/;

export interface ReplTimings {
  /** How long to wait for the greeting after each try, ms. */
  readonly greetingMs: number;
  /** How many tries. */
  readonly tries: number;
  /** The board has said all it had to say when it is quiet this long after greeting, ms. */
  readonly quietMs: number;
  /** How long the board may take over each step of sending a program, ms. */
  readonly answerMs: number;
  /** The pause between two pieces when the board has no raw-paste mode, ms. */
  readonly pieceMs: number;
  /** How long to wait for a program to end after a Ctrl-C, ms, and how many such waits there are. */
  readonly stopMs: number;
  readonly stopTries: number;
}

export const REPL_TIMINGS: ReplTimings = {
  greetingMs: 1500,
  tries: 3,
  quietMs: 100,
  answerMs: 5000,
  pieceMs: 10,
  stopMs: 1000,
  stopTries: 3,
};

/** The older way sends this many bytes at a time (transport_serial.py#L292-L296). */
const PIECE = 256;

export interface EnterResult {
  /** A program of the board's own was running, and Ctrl-C stopped it. */
  readonly interrupted: boolean;
  /** Everything received on the way. */
  readonly seen: string;
}

const latin1 = (bytes: Uint8Array): string => {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
};
const bytesOf = (text: string): Uint8Array =>
  Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff);
/** Text a program printed: UTF-8, with a stray byte shown as "�" and `\r\n` as a new line. */
const readable = (raw: string): string =>
  new TextDecoder().decode(bytesOf(raw)).replaceAll('\r\n', '\n');

export class RawRepl {
  readonly #link: ByteLink;
  readonly #timings: ReplTimings;
  /** What was received and not yet read, one character per byte. */
  #inbox = '';
  #lost = false;
  #wake: (() => void) | null = null;
  #running = false;
  /** Which run it is, counted: a `stop` must not go on to stop the next one. */
  #turn = 0;
  /** The program is still on its way to the board: a Ctrl-C now would cut it in two. */
  #sending = false;
  /** How many Ctrl-C this run printed inside a callback. */
  #swallowed = 0;
  readonly #detach: (() => void)[];

  constructor(link: ByteLink, timings: Partial<ReplTimings> = {}) {
    this.#link = link;
    this.#timings = { ...REPL_TIMINGS, ...timings };
    this.#detach = [
      link.onBytes((bytes) => {
        this.#inbox += latin1(bytes);
        this.#wake?.();
      }),
      link.onLost(() => {
        this.#lost = true;
        this.#wake?.();
      }),
    ];
  }

  /** Whether a program sent by `run` has started and not ended. */
  get running(): boolean {
    return this.#running;
  }

  /** Stops listening to the link. Sends nothing. */
  dispose(): void {
    for (const detach of this.#detach) detach();
    this.#lost = true;
    this.#wake?.();
  }

  /**
   * Stops whatever runs and enters the raw REPL, as mpremote does (Ctrl-C, then Ctrl-A:
   * transport_serial.py#L178-L212), but never restarts MicroPython. Throws 'silent' when nothing at
   * all came back, 'garbled' when what came back is not MicroPython's greeting; the error's `seen`
   * has it.
   */
  async enter(): Promise<EnterResult> {
    this.#running = false;
    this.#inbox = '';
    let seen = '';
    for (let attempt = 0; attempt < this.#timings.tries; attempt += 1) {
      // The first Ctrl-C can be taken by a program's own `except`, the second stops it.
      await this.#send(`\r${CTRL_C}${CTRL_C}`);
      await this.#send(`\r${CTRL_A}`);
      const answer = await this.#until(GREETING, this.#timings.greetingMs);
      if (answer !== null) {
        seen += answer;
        // A board that was slow may greet once for each try: the next answer must not start there.
        while (await this.#more(this.#timings.quietMs)) this.#inbox = '';
        return { interrupted: seen.includes(INTERRUPTED), seen: readable(seen) };
      }
      seen += this.#inbox;
      this.#inbox = '';
    }
    throw seen === ''
      ? new BoardError('silent', 'The board sent nothing back.')
      : new BoardError('garbled', 'The board did not answer as MicroPython does.', readable(seen));
  }

  /**
   * Runs a program from the board's memory and waits for its end, however long that takes; `stop`
   * ends it sooner. Resolves the error it ended with, '' when it ended well. `onOutput` hears what
   * it prints as it is printed (nothing is kept here: a program may print for hours); `onStart` is
   * called once the whole program is on the board.
   */
  async run(
    program: string,
    hooks: { readonly onOutput?: (text: string) => void; readonly onStart?: () => void } = {},
  ): Promise<string> {
    if (this.#running) throw new Error('A program is running already.');
    this.#running = true;
    this.#turn += 1;
    this.#sending = true;
    try {
      const bytes = latin1(new TextEncoder().encode(program));
      // What is left in the board's line (a byte a stopped program did not read) must go first:
      // raw-paste mode is entered only from an empty line (pyexec.c#L566-L577).
      await this.#send(CTRL_C);
      this.#inbox = '';
      if (await this.#askForRawPaste()) await this.#paste(bytes);
      else await this.#sendInPieces(bytes);
      this.#sending = false;
      hooks.onStart?.();

      const decoder = new TextDecoder();
      this.#swallowed = 0;
      let lately = '';
      const hear = (raw: string) => {
        const text = decoder.decode(bytesOf(raw), { stream: true }).replaceAll('\r\n', '\n');
        lately = (lately + text).slice(-Math.max(text.length, 200));
        if (SWALLOWED.test(lately)) {
          this.#swallowed += 1;
          lately = '';
        }
        if (text !== '') hooks.onOutput?.(text);
      };
      // A `\r` is kept until its `\n` is here, so a line's end is never cut in two.
      for (;;) {
        const end = this.#inbox.indexOf(CTRL_D);
        if (end >= 0) {
          hear(this.#take(end + 1).slice(0, -1));
          break;
        }
        const ready = this.#inbox.endsWith('\r') ? this.#inbox.length - 1 : this.#inbox.length;
        if (ready > 0) hear(this.#take(ready));
        await this.#more(null);
      }
      const error = await this.#until(CTRL_D, this.#timings.answerMs);
      if (error === null) throw this.#garbled('The end of the program’s error did not come.');
      const prompt = await this.#read(1);
      if (prompt !== '>') throw this.#garbled('The board did not end the run as MicroPython does.');
      return readable(error.slice(0, -1));
    } finally {
      this.#running = false;
      this.#sending = false;
    }
  }

  /**
   * Stops the running program with Ctrl-C. Resolves whether it ended; `run`'s own promise then has
   * its result. A program still being sent is sent to its end first (a second or two at most): what
   * is left of one cut in the middle would reach the raw REPL as another program.
   *
   * WHEN TO SEND ANOTHER. One that lands inside a callback (a timer's, a pin's) is printed there and
   * goes no further (MP/py/scheduler.c#L110-L115, MP/py/runtime_utils.c#L30-L40), so the program
   * goes on. That is seen in what it prints, and the next is sent at once. Without it the next waits
   * a whole second, because one that comes while the program tidies up in its `finally` cuts that
   * short. Measured on an ESP32 on 2026-12-24 (`--pace` in scripts/boards/try-board.mjs says how;
   * docs/compatibility.md, "ESP32 boards"): one each 50 or 100 ms ends such a program too, but cut
   * every `finally` that takes 300 ms.
   */
  async stop(): Promise<boolean> {
    const turn = this.#turn;
    const { stopMs, stopTries } = this.#timings;
    const goesOn = () => this.#running && this.#turn === turn && !this.#lost;
    while (this.#sending && goesOn()) await this.#pause(10);
    const giveUp = Date.now() + stopMs * stopTries;
    while (goesOn() && Date.now() < giveUp) {
      const before = this.#swallowed;
      await this.#send(CTRL_C);
      const next = Date.now() + stopMs;
      while (goesOn() && Date.now() < next && this.#swallowed === before) await this.#pause(2);
    }
    return !goesOn();
  }

  /** Leaves the raw REPL, back to the friendly one (transport_serial.py#L214-L216). */
  async leave(): Promise<void> {
    await this.#send(`\r${CTRL_B}`);
  }

  #pause(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async #askForRawPaste(): Promise<boolean> {
    await this.#send(`\x05A${CTRL_A}`);
    const answer = await this.#read(2);
    if (answer === `R${CTRL_A}`) return true;
    if (answer === 'R\x00') return false;
    if (answer === 'ra') {
      // An old MicroPython took the Ctrl-A at the end and greeted again (repl.rst#L262-L267).
      if ((await this.#until(GREETING.slice(2), this.#timings.answerMs)) !== null) return false;
    }
    throw this.#garbled('The board did not take the program as MicroPython does.');
  }

  /** Raw-paste mode, from the window's size to the board's own `\x04`. */
  async #paste(program: string): Promise<void> {
    const size = await this.#read(2);
    const window = size.charCodeAt(0) + size.charCodeAt(1) * 256;
    if (window === 0) throw this.#garbled('The board gave no room for the program.');
    let room = window;
    for (let sent = 0; sent < program.length;) {
      // Wait only when there is no room, but read what is already here.
      while (room === 0 || this.#inbox !== '') {
        const flag = await this.#read(1);
        if (flag === CTRL_A) room += window;
        else if (flag === CTRL_D) {
          // It wants no more: a mistake it saw already. Its error follows as after a run.
          await this.#send(CTRL_D);
          return;
        } else throw this.#garbled('The board stopped taking the program.');
      }
      const piece = program.slice(sent, sent + room);
      await this.#send(piece);
      sent += piece.length;
      room -= piece.length;
    }
    await this.#send(CTRL_D);
    // The windows it opened meanwhile, then its `\x04`: the program is in.
    for (;;) {
      const flag = await this.#read(1);
      if (flag === CTRL_D) return;
      if (flag !== CTRL_A) throw this.#garbled('The board did not take the program.');
    }
  }

  /** The older way, with nothing said about room: small pieces and a pause after each. */
  async #sendInPieces(program: string): Promise<void> {
    for (let sent = 0; sent < program.length; sent += PIECE) {
      await this.#send(program.slice(sent, sent + PIECE));
      await new Promise((resolve) => setTimeout(resolve, this.#timings.pieceMs));
      if (this.#lost) throw this.#gone();
    }
    await this.#send(CTRL_D);
    const answer = await this.#read(2);
    if (answer !== 'OK') throw this.#garbled('The board did not take the program.');
  }

  #garbled(message: string): BoardError {
    const seen = readable(this.#inbox);
    this.#inbox = '';
    return new BoardError('garbled', message, seen);
  }

  #gone(): BoardError {
    return new BoardError('lost', 'The board is no longer connected.');
  }

  async #send(text: string): Promise<void> {
    if (this.#lost) throw this.#gone();
    await this.#link.write(bytesOf(text));
  }

  #take(count: number): string {
    const taken = this.#inbox.slice(0, count);
    this.#inbox = this.#inbox.slice(count);
    return taken;
  }

  /** Waits for more bytes, at most `ms` (null: as long as it takes). False when time is up. */
  #more(ms: number | null): Promise<boolean> {
    if (this.#lost) return Promise.reject(this.#gone());
    return new Promise((resolve, reject) => {
      const timer = ms === null ? null : setTimeout(() => settle(false), ms);
      const settle = (got: boolean) => {
        this.#wake = null;
        if (timer !== null) clearTimeout(timer);
        if (this.#lost) reject(this.#gone());
        else resolve(got);
      };
      this.#wake = () => settle(true);
    });
  }

  /** Exactly `count` bytes, within the board's time to answer. */
  async #read(count: number): Promise<string> {
    const until = Date.now() + this.#timings.answerMs;
    while (this.#inbox.length < count) {
      const left = until - Date.now();
      if (left <= 0 || !(await this.#more(left))) {
        if (this.#inbox.length >= count) break;
        throw this.#inbox === ''
          ? new BoardError('silent', 'The board stopped answering.')
          : this.#garbled('The board’s answer was cut short.');
      }
    }
    return this.#take(count);
  }

  /** Everything up to and with `mark`, or null when it did not come in time (nothing is taken). */
  async #until(mark: string, ms: number): Promise<string | null> {
    const until = Date.now() + ms;
    for (;;) {
      const at = this.#inbox.indexOf(mark);
      if (at >= 0) return this.#take(at + mark.length);
      const left = until - Date.now();
      if (left <= 0) return null;
      await this.#more(left);
    }
  }
}
