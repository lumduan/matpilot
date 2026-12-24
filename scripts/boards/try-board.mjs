#!/usr/bin/env node
// Tries src/lib/boards, the code behind /lab/esp32, against a board from Node, without a browser: the
// board's cable is reached over a TCP socket that carries the port's raw bytes both ways (115200
// baud). Prints PASS or FAIL for each check, and what a board has to answer for ADR 0038.
//
//   node scripts/boards/try-board.mjs --fake                 against the unit tests' pretend board
//   BOARD_HOST=… BOARD_PORT=… node scripts/boards/try-board.mjs
//
//   BOARD_LINES_PORT  a second socket on the same host that takes lines of text, "RTS 0", "RTS 1",
//                     "DTR 0", "DTR 1". Without it the board is never restarted from here.
//   BOARD_LIGHT       the pin to switch and read back (2); an LED on it is welcome and not needed.
//                     BOARD_READ: the pin that is read (0, the BOOT button).
//   --restart         also a program that ignores Ctrl-C, which needs the restart over RTS. Without
//                     BOARD_LINES_PORT the board stays busy after it until its EN button is pressed.
//   --callbacks       also Ctrl-C against a program that is nearly always inside a timer's callback
//                     (sent without the bench's guard, which offers no timers).
//   --pace[=ROUNDS]   only this: how often to send Ctrl-C. Counts how many programs ended, and how
//                     many got through their own `finally`, for each way of repeating it (8 rounds).
//                     Uses GPIO 2, and the restart over RTS when a program goes on.
//   --quiet[=ROUNDS]  only this: how soon a board that no longer hears the page lets GPIO 2 go, in a
//                     program that waits and in one that never rests: with the bench's guard, and
//                     with a timer on the board that watches instead (5 rounds).
//
// Nothing is saved on the board, flashed or erased, and it is never soft-reset: every program runs
// from memory. In the toolchain container (no packages are needed):
//   docker run --rm --network host -v "$PWD:/app:ro" -w /app -e BOARD_HOST -e BOARD_PORT \
//     -e BOARD_LINES_PORT --entrypoint node matpilot-toolchain:local scripts/boards/try-board.mjs
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { connect, createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

// The site's TypeScript as it is: Node takes the types out itself, and needs only the file names.
const SRC = new URL('../../src/', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.startsWith('@/')
      ? new URL(specifier.slice(2), SRC)
      : specifier.startsWith('.') && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null;
    if (local) {
      for (const end of ['.ts', '/index.ts', '']) {
        const file = new URL(local.href + end);
        if (file.pathname.endsWith('.ts') && existsSync(fileURLToPath(file))) {
          return { ...next(file.href, context), format: 'module-typescript' };
        }
      }
    }
    // The word tables read a JSON file, which a bundler takes without being told what it is.
    const found = next(local?.href ?? specifier, context);
    return specifier.endsWith('.json') ? { ...found, importAttributes: { type: 'json' } } : found;
  },
});
const { Bench, benchReport } = await import('../../src/lib/boards/index.ts');
const { BoardPort } = await import('../../src/lib/boards/board-port.ts');
const { RawRepl } = await import('../../src/lib/boards/raw-repl.ts');
const { guarded } = await import('../../src/lib/boards/guard.ts');

const FAKE = process.argv.includes('--fake');
const RESTART = process.argv.includes('--restart');
const CALLBACKS = process.argv.includes('--callbacks');
const PACE = process.argv.find((word) => word.startsWith('--pace'));
const QUIET = process.argv.find((word) => word.startsWith('--quiet'));
const LIGHT = Number(process.env.BOARD_LIGHT ?? 2);
const READ = Number(process.env.BOARD_READ ?? 0);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(Boolean(ok));
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}`);
}

const PROGRAMS = {
  hello: 'print("hello")\nprint("สวัสดี")\n',
  blink: `import time
from machine import Pin

light = Pin(${LIGHT}, Pin.OUT)
for count in range(5):
    light.on()
    on = light.value()
    time.sleep_ms(200)
    light.off()
    print("blink", count + 1, "read back", on, light.value())
    time.sleep_ms(200)
`,
  tight: 'while True:\n    pass\n',
  error: `from machine import Pin
Pin(${LIGHT}, Pin.OUT, value=1)
print(1 / 0)
`,
  long: 'for n in range(400):\n    print("a line of about forty characters", n)\n',
  stubborn: `while True:
    try:
        while True:
            pass
    except:
        pass
`,
  callbacks: `import time
from machine import Timer

def busy(timer):
    end = time.ticks_add(time.ticks_ms(), 18)
    while time.ticks_diff(end, time.ticks_ms()) > 0:
        pass

timer = Timer(0, period=20, callback=busy)
try:
    while True:
        time.sleep_ms(1)
finally:
    timer.deinit()
`,
};

// --- The socket as a port ---------------------------------------------------------------------------

async function socketTo(host, port) {
  const socket = connect(port, host);
  await new Promise((resolve, reject) => socket.once('connect', resolve).once('error', reject));
  socket.setNoDelay(true);
  return socket;
}

/**
 * What Bench.connect and BoardPort need of a port, as often as they open it. `wire.quiet` drops the
 * page's signs of life, and `wire.ctrlC` counts the lone Ctrl-C it sent.
 */
async function openPort({ host, port, linesPort }) {
  const wire = { quiet: false, ctrlC: 0 };
  const socket = await socketTo(host, port);
  const lines = linesPort ? await socketTo(host, linesPort) : null;
  lines?.resume();
  let reading = null;
  socket.on('data', (bytes) => reading?.enqueue(new Uint8Array(bytes)));
  socket.on('close', () => {
    reading?.close();
    reading = null;
  });
  const send = (to, what) => new Promise((resolve) => to.write(what, resolve));
  const board = {
    readable: null,
    writable: null,
    open: async () => {
      board.readable = new ReadableStream({
        start: (controller) => (reading = controller),
        cancel: () => (reading = null),
      });
      board.writable = new WritableStream({
        write: async (bytes) => {
          if (bytes.length === 1 && bytes[0] === 0x03) wire.ctrlC += 1;
          if (!(wire.quiet && bytes.length === 1 && bytes[0] === 0x2e)) await send(socket, bytes);
        },
      });
    },
    close: async () => {
      reading = null;
      board.readable = null;
      board.writable = null;
    },
  };
  if (lines) {
    board.setSignals = async ({ dataTerminalReady: dtr, requestToSend: rts }) => {
      if (rts !== undefined) await send(lines, `RTS ${rts ? 1 : 0}\n`);
      if (dtr !== undefined) await send(lines, `DTR ${dtr ? 1 : 0}\n`);
    };
  }
  return { board, wire };
}

// --- The pretend board behind the same two sockets ----------------------------------------------------

async function fakePort() {
  const { FakeBoard, KeyboardInterrupt } = await import('../../src/lib/boards/fake-board.ts');
  const engine = async (source, io) => {
    const call = source.slice(source.lastIndexOf('_mpb('));
    const code = /'([a-z0-9]{8})'/.exec(call)?.[1];
    const mark = (words) => io.print(`\n@mpb ${code} ${words}\n`);
    if (source.includes('gc.mem_free()')) {
      for (const words of [
        'name micropython',
        'version 1.29.0',
        'machine Generic ESP32 module with ESP32',
        'free 166912',
      ]) {
        mark(words);
      }
      return '';
    }
    if (source.includes('def _mpb(code, pins)')) {
      mark(`off ${/\(([\d, ]*)\)\)\nfinally/.exec(source)[1].split(', ').length - 1} 0`);
      return '';
    }
    if (source.includes('.deinit()') && !source.includes('def _mpb(')) {
      if (source.includes('while True')) for (;;) await io.sleep(1000);
      return '';
    }
    const pin = /Pin\((\d+)/.exec(call)?.[1] ?? '-';
    let why = 'end';
    let error = '';
    // Goes round until Ctrl-C, or until the page is not heard for five seconds, as the guard does.
    const forever = async (each) => {
      let heard = 0;
      for (let quiet = 0; quiet < 25; quiet += 1) {
        each?.();
        await io.sleep(200);
        if (io.typed.length !== heard) quiet = 0;
        heard = io.typed.length;
      }
      why = 'gone';
    };
    try {
      if (call.includes('def light(on)')) {
        // The pin changes and nothing lights, as on the real board this was tried with.
        if (call.includes('light(1)')) {
          let on = 0;
          await forever(() => {
            on = 1 - on;
            mark(`back ${on} ${on}`);
          });
        } else mark('back 0 0');
      } else if (call.includes('Hello from')) {
        io.print('Hello from Generic ESP32 module with ESP32\n');
        let count = 0;
        await forever(() => io.print(`${(count += 1)}\n`));
      } else if (call.includes('except:')) {
        for (;;) await sleep(1000);
      } else if (call.includes('hello')) io.print('hello\nสวัสดี\n');
      else if (call.includes('range(5)')) {
        for (let n = 1; n <= 5; n += 1) {
          await io.sleep(20);
          io.print(`blink ${n} read back 1 0\n`);
        }
      } else if (call.includes('range(400)')) {
        for (let n = 0; n < 400; n += 1) io.print(`a line of about forty characters ${n}\n`);
      } else if (call.includes('1 / 0')) {
        error =
          'Traceback (most recent call last):\n  File "<string>", line 3, in <module>\nZeroDivisionError: divide by zero\n';
      } else if (call.includes('value')) await forever(() => mark('value 1'));
      else await forever();
    } catch (thrown) {
      if (!(thrown instanceof KeyboardInterrupt)) throw thrown;
      why = 'stop';
    }
    mark(`off ${why} ${pin} 0`);
    return error;
  };
  const board = new FakeBoard({
    engine,
    swallowed: CALLBACKS ? 1 : 0,
    bootText: 'rst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\r\n',
  });
  await board.open({ baudRate: 115200 });
  const input = board.writable.getWriter();
  const listen = (onSocket) =>
    new Promise((resolve) => {
      const server = createServer(onSocket).listen(0, '127.0.0.1', () => {
        server.unref();
        resolve(server.address().port);
      });
    });
  const port = await listen(async (socket) => {
    socket.on('data', (bytes) => void input.write(new Uint8Array(bytes)));
    for await (const bytes of board.readable) socket.write(bytes);
  });
  const linesPort = await listen((socket) => {
    let rest = '';
    socket.on('data', (bytes) => {
      const said = (rest + bytes).split('\n');
      rest = said.pop();
      for (const words of said) {
        const [line, value] = words.split(' ');
        const name = line === 'RTS' ? 'requestToSend' : 'dataTerminalReady';
        void board.setSignals({ [name]: value === '1' });
      }
    });
  });
  return { host: '127.0.0.1', port, linesPort };
}

// --- How often to send Ctrl-C ---------------------------------------------------------------------------

/** A program that switches a pin on, runs a timer's callback `busy` ms of every 20, and tidies up. */
const paceProgram = ({ busy, first = '', slow = 0 }) => `import time, micropython
from machine import Pin, Timer

def work(timer):
    end = time.ticks_add(time.ticks_ms(), ${busy})
    while time.ticks_diff(end, time.ticks_ms()) > 0:
        pass

pin = Pin(2, Pin.OUT, value=1)
timer = Timer(0)
${busy ? 'timer.init(period=20, callback=work)' : ''}
try:
    while True:
        time.sleep_ms(1)
finally:
    ${first || 'pass'}
    ${busy ? 'timer.deinit()' : 'pass'}
    time.sleep_ms(${slow})
    pin.init(Pin.IN, Pin.PULL_DOWN)
    print('tidied up')
`;

const PACE_PROGRAMS = {
  'callback 18 of every 20 ms': paceProgram({ busy: 18 }),
  'the same, kbd_intr(-1) first in finally': paceProgram({
    busy: 18,
    first: 'micropython.kbd_intr(-1)',
  }),
  'callback 30 ms, asked for every 20': paceProgram({ busy: 30 }),
  'no callback, a finally of 300 ms': paceProgram({ busy: 0, slow: 300 }),
};
/** The gap between two Ctrl-C and for how long, ms; null is the page's own Stop, RawRepl.stop. */
const PACES = {
  'every 1000 ms, 3 times': { gap: 1000, all: 3000 },
  'every 100 ms, 2 s': { gap: 100, all: 2000 },
  'every 50 ms, 2 s': { gap: 50, all: 2000 },
  'the page’s Stop': null,
};

async function measurePace(port, wire, rounds) {
  const link = new BoardPort(port);
  await link.open();
  let repl = new RawRepl(link);
  await repl.enter();
  for (const [name, program] of Object.entries(PACE_PROGRAMS)) {
    console.log(`\n${name}`);
    for (const [pace, blind] of Object.entries(PACES)) {
      const ends = [];
      const sents = [];
      let tidied = 0;
      for (let round = 0; round < rounds; round += 1) {
        let printed = '';
        let over = false;
        const going = repl
          .run(program, { onOutput: (text) => (printed += text) })
          .then(() => (over = true))
          .catch(() => undefined);
        await sleep(400 + Math.random() * 40);
        const start = performance.now();
        const before = wire.ctrlC;
        if (blind) {
          while (!over && performance.now() - start < blind.all) {
            await link.write(Uint8Array.of(3));
            const next = performance.now() + blind.gap;
            while (!over && performance.now() < next) await sleep(2);
          }
        } else {
          await repl.stop();
          await sleep(0);
        }
        const sent = wire.ctrlC - before;
        if (over) {
          ends.push(Math.round(performance.now() - start));
          sents.push(sent);
          if (printed.includes('tidied up')) tidied += 1;
          await repl.run(
            'from machine import Pin, Timer\nTimer(0).deinit()\nPin(2).init(Pin.IN, Pin.PULL_DOWN)\n',
          );
        } else {
          repl.dispose();
          await link.restart();
          await sleep(1500);
          repl = new RawRepl(link);
          await repl.enter();
        }
        await going;
      }
      console.log(
        `  ${pace}: ended ${ends.length} of ${rounds}, tidied up ${tidied} of those` +
          (ends.length ? `; ms ${ends.join(' ')}; Ctrl-C sent ${sents.join(' ')}` : ''),
      );
    }
  }
  await repl.leave();
  repl.dispose();
  await link.close();
}

// --- When the page is no longer heard --------------------------------------------------------------------

/** What the program does for ever, with the pin on: it waits now and then, or never. */
const QUIET_BODIES = {
  'a program that waits': 'while True:\n    time.sleep(0.02)\n',
  'a program that never rests': 'while True:\n    pass\n',
};
/** A timer on the board looks for the page's sign of life each 50 ms, and lets the pin go itself. */
const watched = (body, silence) => `import select, sys, time
from machine import Pin, Timer

pin = Pin(2, Pin.OUT, value=1)
poll = select.poll()
poll.register(sys.stdin.buffer, select.POLLIN)
heard = time.ticks_ms()

def watch(timer):
    global heard
    while poll.poll(0):
        sys.stdin.buffer.read(1)
        heard = time.ticks_ms()
    if time.ticks_diff(time.ticks_ms(), heard) > ${silence}:
        timer.deinit()
        pin.init(Pin.IN, Pin.PULL_DOWN)
        print('let go')

timer = Timer(0, period=50, callback=watch)
try:
${body.replaceAll(/^(?=.)/gm, '    ')}finally:
    timer.deinit()
    pin.init(Pin.IN, Pin.PULL_DOWN)
`;

async function measureQuiet(port, rounds) {
  const link = new BoardPort(port);
  await link.open();
  const repl = new RawRepl(link);
  await repl.enter();
  const guards = {
    'the bench’s guard, 5000 ms of silence': [
      (body) =>
        guarded(`import time\nfrom machine import Pin\nPin(2, Pin.OUT, value=1)\n${body}`, {
          code: 'abcd1234',
          refused: [],
        }),
      1000,
    ],
    'a timer that watches, 700 ms of silence': [(body) => watched(body, 700), 200],
  };
  for (const [name, body] of Object.entries(QUIET_BODIES)) {
    console.log(`\n${name}`);
    for (const [guard, [program, every]] of Object.entries(guards)) {
      const took = [];
      let never = 0;
      for (let round = 0; round < rounds; round += 1) {
        let printed = '';
        let started;
        const onBoard = new Promise((resolve) => (started = resolve));
        const going = repl.run(program(body), {
          onStart: started,
          onOutput: (text) => (printed += text),
        });
        await onBoard;
        let last = 0;
        for (const until = performance.now() + 2000; performance.now() < until;) {
          await link.write(Uint8Array.of(0x2e));
          last = performance.now();
          await sleep(every);
        }
        const early = /let go|@mpb/.test(printed);
        while (!/let go|@mpb/.test(printed) && performance.now() - last < 8000) await sleep(2);
        if (early) took.push('too early');
        else if (/let go|@mpb/.test(printed)) took.push(Math.round(performance.now() - last));
        else never += 1;
        await repl.stop();
        await going;
      }
      console.log(
        `  ${guard}: ${took.length ? `the pin was let go after ms ${took.join(' ')}` : ''}` +
          (never ? `still on after 8000 ms, ${never} of ${rounds}` : ''),
      );
    }
  }
  await repl.leave();
  repl.dispose();
  await link.close();
}

// --- The checks ---------------------------------------------------------------------------------------

const { BOARD_HOST, BOARD_PORT, BOARD_LINES_PORT } = process.env;
if (!FAKE && (!BOARD_HOST || !BOARD_PORT)) {
  console.error('Say BOARD_HOST and BOARD_PORT, or --fake.');
  process.exit(2);
}
const { board, wire } = await openPort(
  FAKE
    ? await fakePort()
    : {
        host: BOARD_HOST,
        port: Number(BOARD_PORT),
        linesPort: BOARD_LINES_PORT ? Number(BOARD_LINES_PORT) : null,
      },
);
if (PACE) {
  await measurePace(board, wire, Number(PACE.split('=')[1] ?? 8));
  process.exit(0);
}
if (QUIET) {
  await measureQuiet(board, Number(QUIET.split('=')[1] ?? 5));
  process.exit(0);
}
const bench = new Bench();
const state = () => bench.getState();
const ending = () => {
  const { last } = state();
  return last ? `${last.end}, pins ${last.pins}, ${last.ms} ms` : 'nothing ended';
};
const ended = (end, ...pins) => state().last?.end === end && pins.includes(state().last.pins);

/** Starts something, presses Stop after `ms`, and returns how long Stop took, ms. */
async function stopAfter(start, ms) {
  const going = start();
  await sleep(ms);
  const from = performance.now();
  await bench.stop();
  await going;
  return Math.round(performance.now() - from);
}

let from = performance.now();
await bench.connect({ requestPort: async () => board });
const { facts, other, restartedOnOpen, interrupted } = state();
check('connects and says what the board is', state().status === 'ready', state().status);
if (facts) {
  console.log(`     ${facts.name} ${facts.version}, "${facts.machine}", ${facts.free} bytes free`);
  console.log(`     chip: ${facts.chip?.name ?? 'not a known one, so no pins are offered'}`);
  console.log(`     in ${Math.round(performance.now() - from)} ms`);
}
if (other) console.log(`     ${other.guess}; it sent: ${JSON.stringify(other.seen)}`);
console.log(`     restarted as the port opened: ${restartedOnOpen ? 'yes' : 'not seen'}`);
console.log(`     a program of its own was stopped: ${interrupted ? 'yes' : 'no'}`);

if (state().status === 'ready') {
  let took = await stopAfter(() => bench.count(), 2500);
  check(
    'says which board it is and counts, until Stop',
    /^Hello from .+\n1\n2\n/.test(state().output) && ended('stopped', 'none'),
    `${took} ms; ${JSON.stringify(state().output)}`,
  );

  await bench.runProgram(PROGRAMS.hello);
  check('says hello, in Thai too', state().output === 'hello\nสวัสดี\n', ending());

  await bench.runProgram(PROGRAMS.blink);
  check(
    `switches pin ${LIGHT} on and off five times, reads it back right, and lets it go`,
    state().output.split(' read back 1 0\n').length === 6 && ended('finished', 'off'),
    ending(),
  );

  took = await stopAfter(() => bench.light('blink', LIGHT, false), 1500);
  const { back } = state();
  check('Stop ends a blinking pin', ended('stopped', 'off'), `${took} ms; ${ending()}`);
  check(
    'and each switch read back right',
    back?.right === back?.all,
    `${back?.right} of ${back?.all}`,
  );

  await bench.runProgram(PROGRAMS.hello);
  check('a second program runs after it', state().output.startsWith('hello\n'), ending());

  took = await stopAfter(() => bench.runProgram(PROGRAMS.tight), 1000);
  check('Stop ends a loop that never rests', ended('stopped', 'none', 'off'), `${took} ms`);

  took = await stopAfter(() => bench.read(READ, 'pull-up'), 1500);
  check(`reads pin ${READ} live`, state().value !== null, `${state().value}; ${ending()}`);

  await bench.runProgram(PROGRAMS.error);
  const { error } = state().last;
  check(
    'an error is shown with its line, and the pin is let go',
    error.includes('line 3') && error.includes('ZeroDivisionError') && ended('error', 'off'),
    `${JSON.stringify(error)}; ${ending()}`,
  );

  await bench.runProgram(PROGRAMS.long);
  check('400 lines come whole', state().output.endsWith('characters 399\n'), ending());

  wire.quiet = true;
  await bench.light('blink', LIGHT, false);
  wire.quiet = false;
  check('a program stops when the page is not heard', ended('not-heard', 'off'), ending());

  if (RESTART) {
    took = await stopAfter(() => bench.runProgram(PROGRAMS.stubborn), 1000);
    check(
      'a program that ignores Ctrl-C ends with a restart of the board',
      state().status === 'ready' && ended('stuck', 'restarted'),
      `${took} ms; ${state().status}; ${ending()}`,
    );
  }
}
const ready = state().status === 'ready';
const report = benchReport(state(), bench.events, {
  browser: 'none: Node over a TCP socket',
  date: new Date(),
});
await bench.disconnect();

if (CALLBACKS && ready) {
  // The bench's own guard offers no timers, so this goes to the raw REPL as it is.
  const link = new BoardPort(board);
  await link.open();
  const repl = new RawRepl(link);
  await repl.enter();
  const before = { ctrlC: wire.ctrlC, printed: '' };
  const going = repl.run(PROGRAMS.callbacks, { onOutput: (text) => (before.printed += text) });
  await sleep(1500);
  const sent = wire.ctrlC;
  const start = performance.now();
  const stopped = await repl.stop();
  const ms = Math.round(performance.now() - start);
  const swallowed = before.printed.split('KeyboardInterrupt').length - 1;
  check(
    'Ctrl-C, repeated, ends a program that is mostly in a callback',
    stopped,
    `${wire.ctrlC - sent} sent in ${ms} ms, ${swallowed} printed inside a callback`,
  );
  if (stopped) {
    await going;
    const error = await repl.run('from machine import Timer\nTimer(0).deinit()\n');
    check('and its timer is off', error === '', error);
    await repl.leave();
  }
  repl.dispose();
  await link.close();
}

console.log(`\n${report}`);
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
