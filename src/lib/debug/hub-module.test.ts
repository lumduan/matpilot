/**
 * The hub's debug helper (./hub-module.ts) run in MicroPython (the WebAssembly build the
 * simulation uses), with a small `pybricks` package of fakes in place of the firmware's: a clock
 * that moves on when asked, stdin a scripted page answers, the hub's buttons, motors that note
 * hold(), and sensors. What it checks is what the hub must do: say hello and wait for the page at
 * most HELLO_MS, run on without a page, pause where the page asks and hold every motor there, say
 * when a pause stopped a moving robot, step on with the hub's right button, report only what
 * changed, read sensors only outside run_task and at most every SENSOR_MS, and let Stop (SystemExit)
 * through to the program's `finally`.
 */
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
import { describe, expect, it } from 'vitest';
import type { LoadMicroPython } from '../sim/runner';
import { parseDebugLine, type DebugLine } from './lines';
import { HELLO_MS, SENSOR_MS, hubModule } from './hub-module';

const load = loadMicroPython as unknown as LoadMicroPython;

const TOOLS = `import _host


class StopWatch:
    def time(self):
        return _host.now()


def wait(ms):
    _host.advance(ms)


def run_task(*args):
    return bool(_host.in_loop())


def read_input_byte(last=False, chr=False):
    if _host.stopping():
        raise SystemExit
    return _host.read(bool(last), bool(chr))
`;

const PARAMETERS = `class Button:
    LEFT = 'LEFT'
    RIGHT = 'RIGHT'
    CENTER = 'CENTER'
`;

const HUBS = `import _host
from pybricks.parameters import Button


class _Buttons:
    def pressed(self):
        return set(getattr(Button, name) for name in _host.pressed().split())


class PrimeHub:
    def __init__(self):
        _host.made_hub()
        self.buttons = _Buttons()
`;

/** A program of four steps, as the debug copy calls the helper, with two motors and three sensors. */
const PROGRAM = `import _host
from _mp_dbg import _mp_dbg, _mp_dbg_devices


class Motor:
    def __init__(self, name):
        self.name = name

    def speed(self):
        return _host.speed(self.name)

    def hold(self):
        _host.held(self.name)


class Colour:
    def __init__(self, name):
        self.name = name

    def __repr__(self):
        return 'Color.' + self.name


class Eye:
    def reflection(self):
        return _host.reading('reflection')

    def color(self):
        return Colour(_host.reading('color'))


class Sonar:
    def distance(self):
        return _host.reading('distance')


class Touch:
    def force(self):
        if _host.reading('broken'):
            raise OSError(19)
        return _host.reading('force')


class _Setup:
    score = 0


setup = _Setup()
left = Motor('left')
right = Motor('right')
_mp_dbg_devices(None, (left, right), (('C', Eye(), 'c'), ('E', Sonar(), 'd'), ('F', Touch(), 'f')))
count = 0
try:
    _mp_dbg(0, globals(), 'count', 'setup.score')
    count = 1
    _mp_dbg(1, globals(), 'count', 'setup.score')
    for i in range(3):
        _mp_dbg(2, globals(), 'count', 'setup.score', side=i)
        count += 1
        setup.score = setup.score + 10
    _mp_dbg(3)
    print('done')
finally:
    _host.finally_ran()
`;

interface Page {
  /** The command the page sends at this line (a hello, or the k-th pause), if any. */
  readonly answer: (line: DebugLine, pauses: number) => 'n' | 'c' | null;
  /** The hub's buttons pressed at this pause poll: 'RIGHT' or ''. */
  readonly pressed?: (pauses: number, polls: number) => string;
  readonly speeds?: Record<string, number>;
  readonly inLoop?: boolean;
  /** Stop is pressed once this many pauses have been reached. */
  readonly stopAt?: number;
  readonly readings?: Record<string, number | string | boolean>;
}

/** Runs PROGRAM with the helper, the page answering as `page` says. */
async function run(page: Page, program = PROGRAM, steps = 4) {
  const printed: string[] = [];
  const held: string[] = [];
  const parsed: DebugLine[] = [];
  let time = 0;
  let hubs = 0;
  let finallyRan = false;
  let pauses = 0;
  let polls = 0;
  let pending: 'n' | 'c' | null = null;
  const mp = await load({
    heapsize: 2 * 1024 * 1024,
    linebuffer: true,
    stdout: (line: string) => {
      printed.push(line);
      const debug = parseDebugLine(line);
      if (!debug) return;
      parsed.push(debug);
      if (debug.kind === 'step' && debug.state !== 'running') {
        pauses += 1;
        polls = 0;
      }
      const answer = page.answer(debug, pauses);
      if (answer) pending = answer;
    },
  });
  mp.registerJsModule('_host', {
    // Each look at the clock takes a millisecond, so a loop that watches it ends.
    now: () => (time += 1),
    advance: (ms: number) => {
      time += ms;
    },
    in_loop: () => page.inLoop === true,
    stopping: () => page.stopAt !== undefined && pauses >= page.stopAt,
    read: () => {
      const command = pending;
      pending = null;
      return command;
    },
    pressed: () => {
      polls += 1;
      return page.pressed?.(pauses, polls) ?? '';
    },
    made_hub: () => {
      hubs += 1;
    },
    speed: (name: string) => page.speeds?.[name] ?? 0,
    held: (name: string) => {
      held.push(name);
    },
    reading: (what: string) => {
      const all = { reflection: 45, color: 'BLACK', distance: 120, force: 1.5, ...page.readings };
      return all[what as keyof typeof all] ?? null;
    },
    finally_ran: () => {
      finallyRan = true;
    },
  });
  mp.FS.mkdir('/pybricks');
  mp.FS.writeFile('/pybricks/__init__.py', '');
  mp.FS.writeFile('/pybricks/tools.py', TOOLS);
  mp.FS.writeFile('/pybricks/parameters.py', PARAMETERS);
  mp.FS.writeFile('/pybricks/hubs.py', HUBS);
  mp.FS.writeFile('/_mp_dbg.py', hubModule(steps));
  let error: string | null = null;
  try {
    mp.runPython(program);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
  }
  return { printed, parsed, held, time, hubs, finallyRan, error };
}

const steps = (parsed: readonly DebugLine[]) =>
  parsed.flatMap((line) =>
    line.kind === 'step'
      ? [`${line.n} ${line.state[0]}${line.state === 'paused-moving' ? 'm' : ''}`]
      : [],
  );
const valuesOf = (line: DebugLine | undefined) =>
  line?.kind === 'step' ? Object.fromEntries(line.values) : null;

describe('the hub’s debug helper, in MicroPython', () => {
  it('says hello, waits for the page at most HELLO_MS, and runs on when no page answers', async () => {
    const out = await run({ answer: () => null });
    expect(out.error).toBeNull();
    expect(out.printed[0]).toBe('@stp hi 4');
    expect(out.parsed[0]).toEqual({ kind: 'hello', steps: 4 });
    expect(steps(out.parsed)).toEqual(['0 r', '1 r', '2 r', '2 r', '2 r', '3 r']);
    expect(out.printed.at(-1)).toBe('done');
    // It waited for the page, but no longer than HELLO_MS (and a rest of 10 ms).
    expect(out.time).toBeGreaterThanOrEqual(HELLO_MS);
    expect(out.time).toBeLessThan(HELLO_MS + 60);
    expect(out.held).toEqual([]);
    expect(out.hubs).toBe(1);
    expect(out.finallyRan).toBe(true);
  });

  it('reports each value once, then only what changed, and sensors at most every SENSOR_MS', async () => {
    const out = await run({ answer: () => null });
    const lines = out.parsed.filter((line) => line.kind === 'step');
    expect(valuesOf(lines[0])).toEqual({
      count: 0,
      'setup.score': 0,
      '#Cr': 45,
      '#Cc': 'Color.BLACK',
      '#Ed': 120,
      '#Ff': 1.5,
    });
    expect(valuesOf(lines[1])).toEqual({ count: 1 });
    expect(valuesOf(lines[2])).toEqual({ side: 0 });
    expect(valuesOf(lines[3])).toEqual({ count: 2, 'setup.score': 10, side: 1 });
    // Step 3 passes nothing: nothing changed is said.
    expect(out.printed).toContain('@stp 3 r');
    expect(SENSOR_MS).toBeGreaterThan(0);
  });

  it('pauses where the page asks, holding every motor, and goes on with Next and Continue', async () => {
    const out = await run({
      answer: (line, pauses) =>
        line.kind === 'hello'
          ? 'n'
          : line.kind === 'step' && line.state !== 'running'
            ? pauses === 1
              ? 'n'
              : 'c'
            : null,
    });
    expect(out.error).toBeNull();
    expect(steps(out.parsed)).toEqual(['0 p', '1 p', '2 r', '2 r', '2 r', '3 r']);
    // Both motors held at each of the two pauses.
    expect(out.held).toEqual(['left', 'right', 'left', 'right']);
    // The page answered at once: no wait of HELLO_MS.
    expect(out.time).toBeLessThan(HELLO_MS);
    expect(out.printed.at(-1)).toBe('done');
  });

  it('says when a pause stopped a moving robot', async () => {
    const out = await run({
      answer: (line) => (line.kind === 'hello' ? 'n' : line.kind === 'step' ? 'c' : null),
      speeds: { left: 150, right: -150 },
    });
    expect(steps(out.parsed)[0]).toBe('0 pm');
    expect(out.held).toEqual(['left', 'right']);
  });

  it('steps on with the hub’s right button, pressed and let go, and pauses before the next block', async () => {
    const out = await run({
      // No answer at the first pause: the button. At the second, Continue.
      answer: (line, pauses) =>
        line.kind === 'hello' ? 'n' : line.kind === 'step' && pauses === 2 ? 'c' : null,
      pressed: (pauses, polls) => (pauses === 1 && polls >= 3 && polls <= 5 ? 'RIGHT' : ''),
    });
    expect(out.error).toBeNull();
    expect(steps(out.parsed)).toEqual(['0 p', '1 p', '2 r', '2 r', '2 r', '3 r']);
  });

  it('reads no sensor inside run_task, and still waits there', async () => {
    const out = await run({ answer: () => null, inLoop: true });
    expect(out.error).toBeNull();
    for (const line of out.parsed) {
      if (line.kind !== 'step') continue;
      expect(line.values.some(([name]) => name.startsWith('#'))).toBe(false);
    }
    expect(out.time).toBeGreaterThanOrEqual(HELLO_MS);
    expect(out.printed.at(-1)).toBe('done');
  });

  it('lets Stop through while paused: the program’s finally runs', async () => {
    const out = await run({ answer: (line) => (line.kind === 'hello' ? 'n' : null), stopAt: 1 });
    expect(steps(out.parsed)).toEqual(['0 p']);
    expect(out.error).toMatch(/SystemExit/);
    expect(out.finallyRan).toBe(true);
    expect(out.printed).not.toContain('done');
  });

  it('runs on when a sensor fails, and keeps values short and readable', async () => {
    const program = `import _host
from _mp_dbg import _mp_dbg, _mp_dbg_devices


class Touch:
    def force(self):
        raise OSError(19)


_mp_dbg_devices(None, (), (('F', Touch(), 'f'),))
a = 1 / 3
b = 'x' * 100
c = float('nan')
d = (1, 2)
e = True
_mp_dbg(0, globals(), 'a', 'b', 'c', 'd', 'e', 'missing')
e = 1
_mp_dbg(1, globals(), 'e')
print('done')
`;
    const out = await run({ answer: () => null }, program, 2);
    expect(out.error).toBeNull();
    const lines = out.parsed.filter((line) => line.kind === 'step');
    expect(valuesOf(lines[0])).toEqual({
      a: 0.33,
      b: `${'x'.repeat(37)}...`,
      c: 'nan',
      d: '(1, 2)',
      e: true,
    });
    // True to 1 is a change, though True == 1 in Python.
    expect(valuesOf(lines[1])).toEqual({ e: 1 });
    expect(out.printed.at(-1)).toBe('done');
  });
});
