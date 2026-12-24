import { afterEach, describe, expect, it } from 'vitest';
import {
  Bench,
  OUTPUT_LIMIT,
  pinsNamed,
  tidyError,
  pinToTry,
  type BenchState,
  type BenchTimings,
} from './bench';
import { FakeBoard, type Engine, type FakeOptions, type ProgramIo } from './fake-board';
import { benchReport } from './report';

const TIMINGS = {
  quietMs: 10,
  listenMs: 40,
  bootMs: 25,
  keepAliveMs: 20,
  repl: { greetingMs: 40, tries: 2, quietMs: 3, answerMs: 200, pieceMs: 0, stopMs: 40 },
  port: { resetMs: 1 },
};
const ESP32 = 'Generic ESP32 module with ESP32';
/** What an ESP32 says after a reset (boot-mode-selection.rst#L237-L253), then its own program. */
const BOOT =
  'ets Jun  8 2016 00:22:57\r\n\r\nrst:0x1 (POWERON_RESET),boot:0x13 (SPI_FAST_FLASH_BOOT)\r\n';

/** The code of the run a program belongs to. */
const codeOf = (source: string) =>
  /'([a-z0-9]{8})'/.exec(source.slice(source.lastIndexOf('_mpb(')))![1]!;

/** The page's own "pins off", sent after every end. */
const isLetGo = (source: string) => source.includes('def _mpb(code, pins)');
/** The programs a board ran, without the page's own ones. */
const ran = (board: FakeBoard) =>
  board.programs.filter((source) => !isLetGo(source) && !source.includes('gc.mem_free()'));

/** A board that answers the page's own programs, and runs `program` for everything else. */
function engine(
  program: (io: ProgramIo, source: string) => Promise<string> = () => Promise.resolve(''),
  machine = ESP32,
  name = 'micropython',
): Engine {
  return async (source, io) => {
    const code = codeOf(source);
    if (source.includes('gc.mem_free()')) {
      for (const line of [`name ${name}`, 'version 1.29.0', `machine ${machine}`, 'free 120000']) {
        io.print(`\n@mpb ${code} ${line}\n`);
      }
      return '';
    }
    if (isLetGo(source)) {
      io.print(
        `\n@mpb ${code} off ${/\(([\d, ]*)\)\)\nfinally/.exec(source)![1]!.split(', ').length - 1} 0\n`,
      );
      return '';
    }
    let why = 'end';
    let error = '';
    try {
      error = await program(io, source);
    } catch {
      why = 'stop';
    }
    io.print(`\n@mpb ${code} off ${why} 2 0\n`);
    return error;
  };
}
const forever = async (io: ProgramIo): Promise<never> => {
  for (;;) await io.sleep(1000);
};

const benches: Bench[] = [];
async function connected(options: FakeOptions = {}, timings: Partial<BenchTimings> = {}) {
  const board = new FakeBoard({ engine: engine(), ...options });
  const bench = new Bench({ timings: { ...TIMINGS, ...timings } });
  benches.push(bench);
  await bench.connect(board.serial);
  return { board, bench };
}
const until = async (bench: Bench, done: (state: BenchState) => boolean) => {
  for (let i = 0; i < 400; i += 1) {
    if (done(bench.getState())) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`Not reached: ${JSON.stringify(bench.getState())}`);
};
afterEach(() => {
  for (const bench of benches.splice(0)) bench.leave();
});
const report = (bench: Bench) =>
  benchReport(bench.getState(), bench.events, {
    browser: 'Chrome 143 on Windows',
    date: new Date('2026-12-24T10:00:00Z'),
  });

describe('connecting', () => {
  it('finds MicroPython, its chip and its free memory', async () => {
    const { board, bench } = await connected();
    expect(bench.getState()).toMatchObject({
      status: 'ready',
      interrupted: false,
      restartedOnOpen: false,
      facts: { name: 'micropython', version: '1.29.0', machine: ESP32, free: 120000 },
    });
    expect(pinToTry(bench.getState().facts)).toBe(2);
    expect([board.resets, board.softResets]).toEqual([0, 0]);
  });

  it('says when it stopped the board’s own program', async () => {
    const { bench } = await connected({ busy: true });
    expect(bench.getState()).toMatchObject({ status: 'ready', interrupted: true });
  });

  it('says when the board restarted as the port opened', async () => {
    const board = new FakeBoard({ engine: engine() });
    const open = board.open.bind(board);
    board.open = async (options) => {
      await open(options);
      setTimeout(() => board.send(BOOT), 2);
    };
    const bench = new Bench({ timings: TIMINGS });
    benches.push(bench);
    await bench.connect(board.serial);
    expect(bench.getState()).toMatchObject({ status: 'ready', restartedOnOpen: true });
    expect(report(bench)).toContain('Restarted as the port opened: yes');
  });

  it('goes back to the start when no port is chosen', async () => {
    const bench = new Bench({ timings: TIMINGS });
    await bench.connect({
      requestPort: () => Promise.reject(new DOMException('', 'NotFoundError')),
    });
    expect(bench.getState()).toMatchObject({
      status: 'idle',
      problem: { key: 'bench.problem.cancelled' },
    });
  });

  it('says when another program has the port', async () => {
    const board = new FakeBoard();
    board.open = () => Promise.reject(new DOMException('', 'NetworkError'));
    const bench = new Bench({ timings: TIMINGS });
    await bench.connect(board.serial);
    expect(bench.getState()).toMatchObject({
      status: 'idle',
      problem: { key: 'bench.problem.cannotOpen' },
    });
  });
});

describe('a board that is not MicroPython', () => {
  it('that says nothing is restarted once, and its first words are shown', async () => {
    const { board, bench } = await connected({
      kind: 'other',
      bootText: `${BOOT}I (31) boot: \u001b[0;32mESP-IDF\u001b[0m 2nd stage bootloader\r\n`,
    });
    const { status, other, restartedOnOpen } = bench.getState();
    expect(status).toBe('other');
    expect(restartedOnOpen).toBe(false);
    expect(other).toMatchObject({ guess: 'other-program', chip: 'ESP32', restarted: true });
    expect(other!.seen).toContain('I (31) boot: ESP-IDF 2nd stage bootloader');
    expect([board.resets, board.bootLoaders]).toEqual([1, 0]);
    // Nothing but the keys that ask who is there.
    expect(new Set(board.received)).toEqual(new Set(['\r', '\x03', '\x01']));
  });

  it('that never says a word is said to be silent', async () => {
    const { bench } = await connected({ kind: 'other' });
    expect(bench.getState().other).toMatchObject({ guess: 'silent', chip: null, seen: '' });
  });

  it('is told apart: empty, in its boot loader, unreadable', async () => {
    const said = async (text: string) => {
      const { bench } = await connected({ kind: 'other', bootText: text });
      return bench.getState().other;
    };
    expect(await said(`${BOOT}invalid header: 0xffffffff\r\n`.repeat(3))).toMatchObject({
      guess: 'empty',
      chip: 'ESP32',
    });
    expect(
      await said('ESP-ROM:esp32s3-20210327\r\nrst:0x1,boot:0x0 (DOWNLOAD(USB/UART0))\r\n'),
    ).toMatchObject({ guess: 'boot-loader', chip: 'ESP32-S3' });
    expect(await said('\xfe\x00\xf8\x80\xe0\xff\x1c\x9c'.repeat(9))).toMatchObject({
      guess: 'unreadable',
    });
  });

  it('can be restarted to hear it again, and may turn out to be MicroPython', async () => {
    const { board, bench } = await connected({ kind: 'other', bootText: BOOT });
    await bench.restart();
    expect(board.resets).toBe(2);
    expect(bench.getState()).toMatchObject({ status: 'other', other: { restarted: true } });
    await bench.disconnect();
    expect(bench.getState().status).toBe('idle');
    expect(board.closed).toBe(1);
  });

  it('is named when it is MicroPython’s relative, and gets no program', async () => {
    const { board, bench } = await connected({
      engine: engine(undefined, 'Board', 'circuitpython'),
    });
    expect(bench.getState()).toMatchObject({
      status: 'other',
      other: { relative: 'circuitpython' },
    });
    await bench.light('blink', 2, false);
    expect(board.programs).toHaveLength(1);
  });

  it('leaves its own words out of the report, and counts them', async () => {
    const { bench } = await connected({
      kind: 'other',
      bootText: `${BOOT}wifi: connected to My Home, 192.0.2.7, mac 00:00:5e:00:53:01\r\n`,
    });
    expect(bench.getState().other!.seen).toContain('My Home');
    const text = report(bench);
    expect(text).toContain('ets Jun  8 2016 00:22:57');
    expect(text).toContain('rst:0x1 (POWERON_RESET)');
    expect(text).toContain('Silicon Labs CP210x (10c4:ea60)');
    expect(text).toContain('(and 1 other lines, left out of this report)');
    expect(text).not.toMatch(/My Home|192\.0\.2|00:00:5e/);
  });
});

describe('running a program', () => {
  it('ends with its output, and the pins off because the board said so', async () => {
    const { board, bench } = await connected({
      engine: engine((io) => {
        io.print('1\n2\n');
        return Promise.resolve('');
      }),
    });
    await bench.runProgram('print(1)\nprint(2)');
    expect(bench.getState()).toMatchObject({
      status: 'ready',
      output: '1\n2\n',
      last: { kind: 'program', end: 'finished', pins: 'off', error: '' },
    });
    // The reserved pins of the chip it found went with it.
    expect(ran(board).at(-1)).toContain('(1, 3, 6, 7, 8, 9, 10, 11, )');
  });

  it('shows the error of a program without the guard’s own lines', async () => {
    const { bench } = await connected({
      engine: engine(() =>
        Promise.resolve(
          'Traceback (most recent call last):\n  File "<stdin>", line 170, in <module>\n  File "<stdin>", line 159, in _mpb\n  File "<string>", line 3, in <module>\nZeroDivisionError: divide by zero\n',
        ),
      ),
    });
    await bench.runProgram('1/0');
    expect(bench.getState().last).toMatchObject({ end: 'error', pins: 'off' });
    expect(bench.getState().last!.error).toBe(
      'Traceback (most recent call last):\n  line 3, in <module>\nZeroDivisionError: divide by zero',
    );
    expect(report(bench)).toContain('error, pins off, ZeroDivisionError: divide by zero');
  });

  it('stops, tells the board it is there meanwhile, and keeps the last reading', async () => {
    let typed: string[] = [];
    const { bench } = await connected({
      engine: engine(async (io, source) => {
        typed = io.typed;
        io.print(`\n@mpb ${codeOf(source)} value 1\n`);
        return await forever(io);
      }),
    });
    const run = bench.read(4, 'digital');
    await until(bench, ({ value }) => value === 1);
    await until(bench, () => typed.length >= 2);
    expect(new Set(typed)).toEqual(new Set(['.']));
    expect(bench.getState()).toMatchObject({ status: 'running', run: { kind: 'read', pin: 4 } });
    await bench.stop();
    await run;
    expect(bench.getState()).toMatchObject({
      status: 'ready',
      value: 1,
      last: { kind: 'read', pin: 4, end: 'stopped', pins: 'off' },
    });
  });

  it('repeats Ctrl-C when one is swallowed, as inside a callback', async () => {
    const { board, bench } = await connected({ swallowed: 2, engine: engine(forever) });
    void bench.runProgram('x');
    await until(bench, () => ran(board).length === 1);
    await bench.stop();
    await until(bench, ({ status }) => status === 'ready');
    expect(bench.getState().last).toMatchObject({ end: 'stopped', pins: 'off' });
    expect(board.resets).toBe(0);
  });

  it('restarts the board when Ctrl-C does not help, and says what that means', async () => {
    const { board, bench } = await connected({
      deaf: true,
      bootText: BOOT,
      engine: engine(forever),
    });
    void bench.light('blink', 2, false);
    await until(bench, () => ran(board).length === 1);
    await bench.stop();
    expect([board.resets, board.bootLoaders]).toEqual([1, 0]);
    expect(bench.getState()).toMatchObject({
      status: 'ready',
      last: { kind: 'blink', pin: 2, end: 'stuck', pins: 'restarted' },
    });
  });

  it('never says "stopped" when even the restart does not help', async () => {
    const { board, bench } = await connected({
      deaf: true,
      nativeUsb: true,
      engine: engine(forever),
    });
    void bench.runProgram('x');
    await until(bench, () => ran(board).length === 1);
    await bench.stop();
    expect(bench.getState()).toMatchObject({
      status: 'stuck',
      last: { end: 'stuck', pins: 'unknown' },
    });
    expect(board.bootLoaders).toBe(0);
    await bench.disconnect();
    expect(bench.getState()).toMatchObject({ status: 'idle', last: { pins: 'unknown' } });
  });

  it('lets every pin go itself when the guard’s last line did not come', async () => {
    let answers = true;
    const { board, bench } = await connected({
      engine: async (source, io) => {
        if (source.includes('gc.mem_free()')) return engine()(source, io);
        if (isLetGo(source)) return answers ? engine()(source, io) : '';
        return 'MemoryError: \n';
      },
    });
    await bench.runProgram('x');
    expect(bench.getState().last).toMatchObject({ end: 'error', pins: 'off' });
    expect(board.programs.at(-1)).toContain('(0, 2, 4, 5, 12, 13, ');
    answers = false;
    await bench.runProgram('x');
    expect(bench.getState().last).toMatchObject({ end: 'error', pins: 'unknown' });
  });

  it('lets nothing start before the pins are let go, and gives up waiting for that', async () => {
    const { board, bench } = await connected(
      {
        engine: (source, io) => (isLetGo(source) ? forever(io) : engine()(source, io)),
      },
      { ownMs: 60 },
    );
    const going = bench.light('on', 2, false);
    await until(bench, () => board.programs.some(isLetGo));
    expect(bench.getState().status).toBe('stopping');
    await bench.runProgram('x');
    expect(ran(board)).toHaveLength(1);
    await going;
    // The board was stopped and asked again, and once more it did not say that the pins are off.
    expect(bench.getState()).toMatchObject({
      status: 'other',
      last: { kind: 'on', end: 'garbled', pins: 'unknown' },
    });
  });

  it('finds the board again when a program’s output cannot be followed', async () => {
    const { bench } = await connected({
      engine: engine((io) => {
        io.print('a\x04b\x04c');
        return Promise.resolve('');
      }),
    });
    await bench.runProgram('x');
    expect(bench.getState()).toMatchObject({
      status: 'ready',
      last: { end: 'garbled', pins: 'off' },
    });
  });

  it('says so when the board stopped because it no longer heard the page', async () => {
    const { bench } = await connected({
      engine: async (source, io) => {
        if (source.includes('gc.mem_free()') || isLetGo(source)) return engine()(source, io);
        io.print(`\n@mpb ${codeOf(source)} off gone 2,4 0\n`);
        return '';
      },
    });
    await bench.runProgram('x');
    expect(bench.getState().last).toMatchObject({ end: 'not-heard', pins: 'off' });
  });

  it('keeps the last of a very long output', async () => {
    const { bench } = await connected({
      engine: engine((io) => {
        for (let i = 0; i < 40; i += 1) io.print(`${'x'.repeat(999)}\n`);
        io.print('the end\n');
        return Promise.resolve('');
      }),
    });
    await bench.runProgram('x');
    const { output, cut } = bench.getState();
    expect(cut).toBe(true);
    expect(output.length).toBeLessThanOrEqual(OUTPUT_LIMIT);
    expect(output.endsWith('the end\n')).toBe(true);
  });

  it('does not send a program that is too long, nor a second one', async () => {
    const { board, bench } = await connected({ engine: engine(forever) });
    await bench.runProgram('x'.repeat(9000));
    expect(bench.getState().problem).toEqual({ key: 'bench.problem.tooLong' });
    void bench.light('blink', 2, false);
    await until(bench, () => ran(board).length === 1);
    await bench.runProgram('print(4)');
    await bench.stop();
    expect(ran(board)).toHaveLength(1);
  });
});

describe('the first run', () => {
  it('counts on the screen until it is stopped, and uses no pins', async () => {
    const { board, bench } = await connected({
      engine: engine(async (io) => {
        io.print('Hello from a board\n1\n');
        return forever(io);
      }),
    });
    void bench.count();
    await until(bench, ({ output }) => output.includes('board\n1'));
    expect(bench.getState()).toMatchObject({
      status: 'running',
      run: { kind: 'count', pin: null },
    });
    expect(ran(board).at(-1)).toContain('Hello from');
    await bench.stop();
    await until(bench, ({ status }) => status === 'ready');
    expect(bench.getState()).toMatchObject({
      output: 'Hello from a board\n1\n',
      last: { kind: 'count', end: 'stopped' },
    });
    expect(report(bench)).toContain('run: count\n');
  });
});

describe('a light on a pin', () => {
  const held = { engine: engine(forever) };

  it('is read back after each switch: a board with nothing to light says something true', async () => {
    let reads = 1;
    const { bench } = await connected({
      engine: engine(async (io, source) => {
        const back = (on: number, read: number | string) =>
          io.print(`\n@mpb ${codeOf(source)} back ${on} ${read}\n`);
        if (source.includes('NeoPixel(Pin(')) back(1, '-');
        else {
          back(1, reads);
          back(0, 0);
          back(1, reads);
        }
        return forever(io);
      }),
    });
    const back = async (colour: boolean) => {
      void bench.light('blink', 2, colour);
      await until(bench, ({ back }) => back !== null && (colour || back.all === 3));
      const said = bench.getState().back;
      await bench.stop();
      await until(bench, ({ status }) => status === 'ready');
      return said;
    };
    expect(await back(false)).toEqual({ on: true, value: 1, right: 3, all: 3 });
    expect(report(bench)).toContain(
      'ended: blink, pin 2, stopped, pins off, read back right 3 of 3',
    );
    reads = 0;
    expect(await back(false)).toEqual({ on: true, value: 0, right: 1, all: 3 });
    expect(await back(true)).toEqual({ on: true, value: null, right: 0, all: 1 });
    expect(bench.getState().output).toBe('');
  });

  it('goes on, blinks and goes off, one press each', async () => {
    const { board, bench } = await connected(held);
    void bench.light('on', 2, false);
    await until(bench, () => ran(board).length === 1);
    expect(bench.getState()).toMatchObject({ status: 'running', run: { kind: 'on', pin: 2 } });

    void bench.light('blink', 2, false);
    await until(bench, () => ran(board).length === 2);
    expect(bench.getState()).toMatchObject({ status: 'running', run: { kind: 'blink', pin: 2 } });

    // Off stops what runs, and is a program of its own, so that the pin is read back.
    void bench.light('off', 2, false);
    await until(bench, () => ran(board).length === 3);
    expect(ran(board).at(-1)).toContain('light(0)');
  });

  it('is switched off by a program of its own when none is running', async () => {
    const { board, bench } = await connected();
    await bench.light('off', 2, false);
    expect(ran(board).at(-1)).toContain('light(0)');
    expect(bench.getState().last).toMatchObject({ kind: 'off', end: 'finished', pins: 'off' });
  });

  it('on another pin takes over from the first', async () => {
    const { board, bench } = await connected(held);
    void bench.light('on', 2, false);
    await until(bench, () => ran(board).length === 1);
    void bench.light('off', 4, false);
    await until(bench, () => ran(board).length === 2);
    expect(ran(board).at(-1)).toContain('Pin(4, Pin.OUT)');
  });

  it('never takes over from a program or a reading', async () => {
    const { board, bench } = await connected(held);
    void bench.runProgram('x');
    await until(bench, () => ran(board).length === 1);
    await bench.light('on', 2, false);
    expect(ran(board)).toHaveLength(1);
    expect(bench.getState().run).toEqual({ kind: 'program', pin: null });
  });
});

describe('the end of a connection', () => {
  it('stops the program first when Disconnect is pressed, and leaves the raw REPL', async () => {
    const { board, bench } = await connected({ engine: engine(forever) });
    void bench.light('blink', 2, false);
    await until(bench, ({ status }) => status === 'running');
    await bench.disconnect();
    expect(bench.getState()).toMatchObject({
      status: 'idle',
      last: { end: 'stopped', pins: 'off' },
    });
    expect([board.mode, board.closed, board.resets, board.softResets]).toEqual([
      'friendly',
      1,
      0,
      0,
    ]);
  });

  it('sends Ctrl-C when the page is left in the middle of a program', async () => {
    const { board, bench } = await connected({ engine: engine(forever) });
    void bench.light('blink', 2, false);
    await until(bench, ({ status }) => status === 'running');
    bench.leave();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(board.received.endsWith('\x03')).toBe(true);
    expect([board.closed, board.mode]).toEqual([1, 'raw']);
  });

  it('says what is not known when the cable is pulled in the middle of a program', async () => {
    const { board, bench } = await connected({ engine: engine(forever) });
    void bench.light('blink', 2, false);
    await until(bench, ({ status }) => status === 'running');
    board.unplug();
    await until(bench, ({ status }) => status === 'idle');
    expect(bench.getState()).toMatchObject({
      lost: true,
      last: { kind: 'blink', pin: 2, end: 'lost', pins: 'unknown' },
    });
    expect(report(bench)).toContain('cable or board gone while a program ran');
  });

  it('ends quietly when it is pulled at any other moment', async () => {
    const idle = await connected();
    idle.board.unplug();
    await until(idle.bench, ({ status }) => status === 'idle');
    expect(idle.bench.getState()).toMatchObject({ lost: true, last: null });

    for (const unplugAfter of [1, 3, 5, 8, 200, 500]) {
      const { bench } = await connected({ unplugAfter });
      await until(bench, ({ status }) => status === 'idle');
      expect(bench.getState().lost, String(unplugAfter)).toBe(true);
    }
  });
});

describe('what the guard’s last line means', () => {
  it('names the pins to let go', () => {
    expect(pinsNamed('off end 2,18 0')).toEqual([2, 18]);
    expect(pinsNamed('off stop - 0')).toEqual([]);
    expect(pinsNamed(null)).toBeNull();
    expect(pinsNamed('off')).toBeNull();
  });

  it('and an error keeps what a person needs of it', () => {
    expect(tidyError('  File "<string>", line 1\nSyntaxError: invalid syntax\n')).toBe(
      'line 1\nSyntaxError: invalid syntax',
    );
  });
});
