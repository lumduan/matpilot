/**
 * The client and the guard against real MicroPython: the WebAssembly build MatPilot already has
 * (v1.29.0) has the real raw REPL in it (`replInit`, `replProcessChar`), so what is checked here is
 * its own compiler, its own exceptions and its own `import`. Two things it has not got:
 * - raw-paste mode: it answers `R\x01` and then reads its input with a function that is always 0
 *   there (https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2/ports/webassembly/mphalport.h#L30),
 *   so the program goes in the older way here, and raw-paste mode is tested with ./fake-board.ts;
 * - a chip: `machine`, `neopixel`, `time` and `select` are stand-ins below, on a clock of their own,
 *   which remember every pin's state.
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BoardPort } from './board-port';
import { FakeBoard } from './fake-board';
import { ALLOWED_MODULES, guarded, letGoProgram } from './guard';
import { MarkerFilter } from './markers';
import { probeProgram, readFacts } from './probe';
import { COUNT_PROGRAM, EXAMPLES, lightProgram, readProgram } from './programs';
import { RawRepl } from './raw-repl';

const STAND_INS = `
import sys
class Thing:
    pass
bench = Thing()
bench.pins = {}
bench.pwms = []
bench.lights = []

class Pin:
    IN = 1
    OUT = 3
    OPEN_DRAIN = 7
    PULL_DOWN = 1
    PULL_UP = 2
    IRQ_FALLING = 2
    IRQ_RISING = 1
    DRIVE_0 = 0
    def __init__(self, number, mode=-1, pull=-1, value=None):
        if not isinstance(number, int) or not 0 <= number < 40:
            raise ValueError('invalid pin')
        self.number = number
        self.handler = None
        self.level = 0
        self.mode = 0
        self.pull = -1
        self.hold = False
        bench.pins[number] = self
        self.init(mode, pull, value)
    def init(self, mode=-1, pull=-1, value=None, hold=None):
        if hold is not None:
            if bench.old:
                raise TypeError('extra keyword arguments given')
            self.hold = hold
        if self.number >= 34 and (mode == Pin.OUT or pull != -1):
            raise ValueError('pin can only be input')
        if value is not None:
            self.level = value
        if mode != -1:
            self.mode = mode
            self.pull = pull
    def value(self, level=None):
        if level is None:
            return self.level
        self.level = 1 if level else 0
    def irq(self, handler=None, trigger=3):
        self.handler = handler

class PWM:
    def __init__(self, pin, freq=5000, duty_u16=0):
        self.pin = pin
        self.on = True
        bench.pwms.append(self)
    def duty_u16(self, value):
        self.duty = value
    def deinit(self):
        self.on = False

class ADC:
    ATTN_11DB = 3
    def __init__(self, pin, atten=0):
        self.pin = pin
    def read_u16(self):
        return 40000

class Signal:
    def __init__(self, pin, invert=False):
        self.pin = pin
        self.invert = invert
    def on(self):
        self.pin.value(0 if self.invert else 1)

class NeoPixel:
    def __init__(self, pin, n, bpp=3):
        self.bpp = bpp
        self.now = [(0,) * bpp] * n
        self.shown = None
        pin.init(Pin.OUT)
        bench.lights.append(self)
    def __setitem__(self, i, colour):
        self.now[i] = colour
    def fill(self, colour):
        self.now = [colour] * len(self.now)
    def write(self):
        self.shown = list(self.now)

machine = Thing()
machine.Pin = Pin
machine.PWM = PWM
machine.ADC = ADC
machine.Signal = Signal
machine.reset = lambda: bench.log.append('RESET')
neopixel = Thing()
neopixel.NeoPixel = NeoPixel

time = Thing()
def ticks_ms():
    return bench.ms
def sleep_ms(ms):
    bench.ms += ms
    if bench.stop_at is not None and bench.ms >= bench.stop_at:
        bench.stop_at = bench.ms + 100 if bench.twice else None
        bench.interrupt()
time.ticks_ms = ticks_ms
time.ticks_diff = lambda a, b: a - b
time.sleep_ms = sleep_ms
time.sleep = lambda s: sleep_ms(int(s * 1000))

class Poll:
    def register(self, stream, flags):
        pass
    def poll(self, ms):
        # The page sends one byte a second, until it is gone.
        heard = min(bench.ms, bench.gone_at) // 1000
        return [1] if heard > bench.read else []
class Input:
    def read(self, count):
        bench.read += count
        return '.' * count
select = Thing()
select.POLLIN = 1
select.poll = Poll
stdin = Thing()
stdin.buffer = Input()
system = Thing()
for key in dir(sys):
    setattr(system, key, getattr(sys, key))
system.stdin = stdin
for name in ('machine', 'neopixel', 'time', 'select'):
    sys.modules[name] = globals()[name]
sys.modules['sys'] = system

def reset_bench(stop_at, gone_at, twice, interrupt):
    bench.ms = 0
    bench.read = 0
    bench.stop_at = stop_at
    bench.gone_at = gone_at
    bench.twice = twice
    bench.interrupt = interrupt
    bench.pins.clear()
    bench.pwms.clear()
    bench.lights.clear()
    bench.log = []
    bench.old = False

def state_of_bench():
    import json
    return json.dumps({
        'pins': [[n, p.mode, p.pull, p.handler is None] for n, p in sorted(bench.pins.items())],
        'pwms': [p.on for p in bench.pwms],
        'lights': [p.shown for p in bench.lights],
        'held': [n for n, p in sorted(bench.pins.items()) if p.hold],
        'log': bench.log,
        'ms': bench.ms,
    })
`;

interface Runtime {
  runPython(source: string): unknown;
  replInit(): void;
  replProcessChar(char: number): number;
  readonly globals: { get(name: string): unknown };
  readonly _module: { _mp_sched_keyboard_interrupt(): void };
}
interface State {
  readonly pins: [number: number, mode: number, pull: number, noHandler: boolean][];
  readonly pwms: boolean[];
  readonly lights: number[][][];
  readonly held: number[];
  readonly log: string[];
  readonly ms: number;
}

let python: Runtime;
let out: (bytes: Uint8Array) => void = () => undefined;

beforeAll(async () => {
  python = (await loadMicroPython({
    linebuffer: false,
    stdout: (bytes: Uint8Array) => out(bytes),
  } as never)) as unknown as Runtime;
  python.runPython(STAND_INS);
  python.replInit();
});

type Reset = (stop: number | null, gone: number, twice: boolean, interrupt: () => void) => void;
const setUp = ({ stopAt = null as number | null, goneAt = 1e9, twice = false } = {}) =>
  (python.globals.get('reset_bench') as Reset)(stopAt, goneAt, twice, () =>
    python._module._mp_sched_keyboard_interrupt(),
  );
const state = (): State =>
  JSON.parse((python.globals.get('state_of_bench') as () => string)()) as State;

/** Everything the REPL answers to these keys. */
function type(text: string): string {
  let said = '';
  out = (bytes) => (said += String.fromCharCode(...bytes));
  for (const byte of new TextEncoder().encode(text)) python.replProcessChar(byte);
  out = () => undefined;
  return said;
}

/** Runs a program inside the guard, in the real raw REPL. */
function run(source: string, refused: readonly number[] | null = [1, 3, 6, 7, 8, 9, 10, 11]) {
  const code = 'abc123';
  expect(type('\r\x03\x01')).toMatch(/raw REPL; CTRL-B to exit\r\n>$/);
  const said = type(`${guarded(source, { code, refused })}\x04`);
  const parts = /^OK([^\x04]*)\x04([^\x04]*)\x04>$/.exec(said);
  if (!parts) throw new Error(`Not a raw REPL answer: ${JSON.stringify(said)}`);
  const filter = new MarkerFilter(code);
  const { text, marked } = filter.push(utf8(parts[1]!));
  return { text: text + filter.flush(), marked, error: utf8(parts[2]!) };
}
const utf8 = (raw: string) =>
  new TextDecoder()
    .decode(Uint8Array.from(raw, (char) => char.charCodeAt(0)))
    .replaceAll('\r\n', '\n');

const LET_GO = [1, 1, true]; // Pin.IN, Pin.PULL_DOWN, no handler

beforeEach(() => setUp());

describe('the guard, in real MicroPython', () => {
  it('runs a program as it is, with any letters in it', () => {
    const { text, marked, error } = run(`print('hello', "it's", 'ไทย', '\\\\', '\\x04' == chr(4))`);
    expect(error).toBe('');
    expect(text).toBe("hello it's ไทย \\ True\n");
    expect(marked).toEqual(['off end - 0']);
  });

  it('switches everything off at the end of a program', () => {
    const { marked, error } = run(`
from machine import Pin, PWM, Signal
from neopixel import NeoPixel
import machine
a = Pin(2, Pin.OUT, value=1)
b = PWM(Pin(4), freq=1000)
b.duty_u16(30000)
c = NeoPixel(Pin(5), 2)
c[0] = (9, 9, 9)
c.write()
d = Pin(18, Pin.IN, Pin.PULL_UP)
d.irq(handler=print, trigger=Pin.IRQ_FALLING)
e = Signal(19, Pin.OUT, invert=True)
e.on()
f = machine.Pin(35, machine.Pin.IN)
`);
    expect(error).toBe('');
    const now = state();
    expect(now.pins).toEqual([
      [2, ...LET_GO],
      [4, ...LET_GO],
      [5, ...LET_GO],
      [18, ...LET_GO],
      [19, ...LET_GO],
      [35, 1, -1, true],
    ]);
    expect(now.pwms).toEqual([false]);
    expect(now.lights).toEqual([
      [
        [0, 0, 0],
        [0, 0, 0],
      ],
    ]);
    expect(marked).toEqual(['off end 2,4,5,18,19,35 0']);
  });

  it('lets go of a pin that was told to hold its state', () => {
    run('from machine import Pin\nPin(2, Pin.OUT, value=1).init(hold=True)');
    expect(state().pins).toEqual([[2, ...LET_GO]]);
    expect(state().held).toEqual([]);
  });

  it('is followed by the page’s own "pins off", which works on an old MicroPython too', () => {
    for (const old of [false, true]) {
      setUp();
      type('\r\x03\x01');
      type(`bench.old = ${old ? 'True' : 'False'}\nmachine.Pin(4, machine.Pin.OUT, value=1)\x04`);
      const said = type(`${letGoProgram('abc123', [2, 4, 35, 77])}\x04`);
      expect(said).toMatch(/^OK\r?\n@mpb abc123 off 4 0\r?\n\x04\x04>$/);
      expect(state().pins).toEqual([
        [2, ...LET_GO],
        [4, ...LET_GO],
        [35, 1, -1, true],
      ]);
    }
  });

  it('switches everything off after an error, and shows the error with its line', () => {
    const { marked, error } = run(
      'from machine import Pin\nlight = Pin(2, Pin.OUT, value=1)\nprint(1 / 0)\n',
    );
    expect(state().pins).toEqual([[2, ...LET_GO]]);
    expect(marked).toEqual(['off end 2 0']);
    expect(error).toContain('File "<string>", line 3, in <module>');
    expect(error).toContain('ZeroDivisionError');
  });

  it('switches everything off when it is stopped, even twice', () => {
    for (const twice of [false, true]) {
      setUp({ stopAt: 1200, twice });
      const { marked, error } = run(lightProgram('blink', 2, false, 'abc123'));
      expect(error).toBe('');
      expect(marked).toEqual(['back 1 1', 'back 0 0', 'back 1 1', 'off stop 2 0']);
      expect(state().pins).toEqual([[2, ...LET_GO]]);
    }
  });

  it('switches a pin on, off and blinks it, reads it back, and always ends with it off', () => {
    for (const colour of [false, true]) {
      for (const action of ['on', 'off', 'blink'] as const) {
        setUp({ stopAt: action === 'off' ? null : 2600 });
        const { text, error, marked } = run(lightProgram(action, 2, colour, 'abc123'));
        expect(error, action).toBe('');
        expect(text, action).toBe('');
        const on = action === 'off' ? 0 : 1;
        expect(marked[0], action).toBe(`back ${on} ${colour ? '-' : on}`);
        expect(marked.at(-1), action).toBe(`off ${action === 'off' ? 'end' : 'stop'} 2 0`);
        expect(state().pins, action).toEqual([[2, ...LET_GO]]);
        if (colour) expect(state().lights, action).toEqual([[[0, 0, 0]]]);
      }
    }
  });

  it('stops by itself when the page is gone, and not while it is there', () => {
    setUp({ goneAt: 8000 });
    const { marked } = run(lightProgram('blink', 2, false, 'abc123'));
    expect(marked.at(-1)).toBe('off gone 2 0');
    expect(state().ms).toBeGreaterThan(12_000);
    expect(state().ms).toBeLessThan(14_000);
    expect(state().pins).toEqual([[2, ...LET_GO]]);

    setUp({ stopAt: 60_000 });
    expect(run(lightProgram('blink', 2, true, 'abc123')).marked.at(-1)).toBe('off stop 2 0');
    expect(state().lights).toEqual([[[0, 0, 0]]]);
  });

  it('shows a mistake in the program, and runs nothing', () => {
    const { text, error, marked } = run('print(1)\nif x\n');
    expect(text).toBe('');
    expect(error).toContain('line 2');
    expect(error).toContain('SyntaxError');
    expect(marked).toEqual(['off end - 0']);
  });

  it('never lets a program near the storage, the radio or a restart', () => {
    for (const name of [
      ...['os', 'uos', 'vfs', 'io', 'uio', 'builtins', 'esp', 'esp32', 'flashbdev'],
      ...['network', 'bluetooth', 'socket', 'asyncio', '_thread', 'micropython', 'main', 'js'],
    ]) {
      expect(run(`import ${name}`).error, name).toContain('ImportError');
      expect(run(`from ${name} import *`).error, name).toContain('ImportError');
      expect(run(`__import__('${name}')`).error, name).toContain('ImportError');
    }
    for (const use of ["open('main.py', 'w')", "execfile('main.py')", 'input()']) {
      expect(run(use).error, use).toContain('OSError');
    }
    for (const name of ['reset', 'soft_reset', 'mem32', 'deepsleep', 'Timer', 'SDCard']) {
      expect(run(`import machine\nmachine.${name}`).error, name).toContain('AttributeError');
      expect(run(`from machine import ${name}`).error, name).not.toBe('');
    }
    for (const name of ['modules', 'path', 'stdin', 'stdout', 'exit']) {
      expect(run(`import sys\nsys.${name}`).error, name).toContain('AttributeError');
    }
    expect(state().log).toEqual([]);
  });

  it('says which board it is and counts, on the screen, with no pins', () => {
    setUp({ stopAt: 2500 });
    const { text, error, marked } = run(COUNT_PROGRAM);
    expect(error).toBe('');
    expect(text).toMatch(/^Hello from .+\n1\n2\n3\n$/);
    expect(marked).toEqual(['off stop - 0']);
  });

  it('imports what it offers, by the old names too', () => {
    for (const name of ALLOWED_MODULES) {
      expect(run(`import ${name}\nimport u${name}`).error, name).toBe('');
    }
  });

  it('puts import and open back afterwards, and leaves no name behind', () => {
    run('import time');
    expect(type('\x01')).toMatch(/>$/);
    expect(type('import os\nprint(open, __import__)\n\x04')).toMatch(
      /^OK<function> <function>\r?\n\x04\x04>$/,
    );
    expect(type("print([n for n in dir() if n.startswith('_mpb')])\x04")).toMatch(
      /^OK\[\]\r?\n\x04\x04>$/,
    );
  });

  it('refuses the board’s own pins, and every pin of a chip it does not know', () => {
    expect(run('from machine import Pin\nPin(6, Pin.OUT)').error).toContain('kept for the board');
    expect(run('import machine\nmachine.PWM(1)').error).toContain('kept for the board');
    expect(run('from machine import Pin\nPin(2, Pin.OUT)', null).error).toContain('does not know');
    expect(state().pins).toEqual([]);
    expect(run('print(1)', null).text).toBe('1\n');
  });

  it('ends quietly on SystemExit, which would restart the board', () => {
    const { error, marked } = run('raise SystemExit');
    expect(error).toBe('');
    expect(marked).toEqual(['off end - 0']);
  });

  it('reads a pin, a button and an amount', () => {
    for (const [kind, pin, value] of [
      ['digital', 34, 0],
      ['pull-up', 0, 0],
      ['amount', 34, 40000],
    ] as const) {
      setUp({ stopAt: 350 });
      const { marked, error } = run(readProgram(pin, kind, 'abc123'));
      expect(error, kind).toBe('');
      expect(marked.slice(0, 2), kind).toEqual([`value ${value}`, `value ${value}`]);
      expect(marked.at(-1)).toBe(`off stop ${pin} 0`);
    }
  });

  it('runs every example to its end', () => {
    for (const { id, source } of EXAMPLES) {
      setUp();
      const { error, marked, text } = run(source(2, 0));
      expect(error, id).toBe('');
      expect(marked.at(-1), id).toMatch(/^off end \S+ 0$/);
      expect(text.trim(), id).not.toBe('');
    }
  });

  it('is sent in plain ASCII', () => {
    const sent = guarded("print('ไทย 🙂 \x04 \x03 \r\n')", { code: 'a', refused: [] });
    expect(sent).toMatch(/^[\n\x20-\x7e]*$/);
  });
});

describe('the client, talking to real MicroPython', () => {
  /** The WebAssembly REPL as a port. It has no raw-paste mode that works, so it says "not here". */
  const wasmPort = () => {
    const board = new FakeBoard({ kind: 'other' });
    const write = (bytes: Uint8Array) => {
      let keys = new TextDecoder().decode(bytes);
      while (keys !== '') {
        const at = keys.indexOf('\x05A\x01');
        const said = type(at < 0 ? keys : keys.slice(0, at));
        if (said !== '') board.send(said);
        if (at < 0) return;
        board.send('R\x00');
        keys = keys.slice(at + 3);
      }
    };
    const open = board.open.bind(board);
    board.open = async (options) => {
      await open(options);
      board.writable = new WritableStream({ write });
    };
    return board;
  };

  it('enters, asks what it is, runs, hears an error, and leaves', async () => {
    const port = new BoardPort(wasmPort(), { resetMs: 1 });
    await port.open();
    const repl = new RawRepl(port, { greetingMs: 500, quietMs: 5, pieceMs: 0 });
    await repl.enter();

    let said = '';
    const onOutput = (text: string) => (said += text);
    expect(await repl.run(probeProgram('abc'), { onOutput })).toBe('');
    const facts = readFacts(new MarkerFilter('abc').push(said).marked);
    expect(facts).toMatchObject({ name: 'micropython', version: '1.29.0', chip: null });

    said = '';
    const error = await repl.run(guarded('print("ดี")\nnothing', { code: 'abc', refused: [] }), {
      onOutput,
    });
    expect(said).toContain('ดี\n');
    expect(error).toContain("NameError: name 'nothing' isn't defined");
    await repl.leave();
    expect(type('\r')).toContain('>>> ');
    await port.close();
  });
});
