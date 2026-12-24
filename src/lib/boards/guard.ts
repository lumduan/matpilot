/**
 * The Python put round every program this page sends to a board, so that what it switched on goes
 * off however it ends, nothing is ever written to the board's storage, and a board that no longer
 * hears the page stops by itself.
 *
 * It is a seat belt for a person trying things out, not a lock against somebody who wants to break
 * out of it: the program is the person's own.
 *
 * What it does, with `MP` for
 * https://github.com/micropython/micropython/blob/0fd6c573ea815774668bbb16b8e197c8822368b2 (v1.29.0):
 *
 * 1. **The pins go off in `finally`.** Every pin, PWM and colour light the program makes is
 *    remembered. At the end, whatever the end is, colour lights are set to black, PWM is stopped,
 *    and each pin is let go: an input with a weak pull towards 0 V. Letting go is safer than
 *    writing 0, which would switch ON whatever is wired the other way round. MicroPython itself does
 *    none of this: a pin keeps its state after a program, and even after a soft reset
 *    (MP/ports/esp32/machine_pin.c#L74-L89).
 *    A pin that was told to `hold` its state is told not to, or it would keep it.
 *    The first thing `finally` does is stop listening to Ctrl-C (`micropython.kbd_intr(-1)`,
 *    MP/docs/library/micropython.rst#L185-L194), so a second Stop cannot cut it short.
 * 2. **It says so.** After letting go it prints one line that only this run could print (it has the
 *    run's own code, `./markers.ts`). The page tells a person that the pins are off only when it has
 *    read that line.
 * 3. **Nothing is stored.** `open` is refused, and only the modules in `ALLOWED` can be imported:
 *    not `os`, `vfs`, `esp`, `esp32` (files and flash), nor `network` and `bluetooth` (which also
 *    keep settings in flash, and whose radio can be too much for a weak USB port). `machine` is a
 *    small copy of itself: pins, PWM, amounts, and timing a pulse; no `reset`, no sleep modes, no
 *    timers that would run on after the end. `sys` has only the board's name and version. `import`
 *    can be replaced like this because the ESP32 port has MICROPY_CAN_OVERRIDE_BUILTINS
 *    (MP/py/runtime.c#L1526-L1548); a board that has not is found out at the start, and the program
 *    does not run.
 * 4. **The flash's and the cable's pins are refused** (./chips.ts).
 * 5. **It stops when the page is gone.** While a program runs the page sends one byte each second
 *    (`KEEP_ALIVE`). The program's own waits (`time.sleep`, `sleep_ms`) read them, and when none came
 *    for `SILENCE_MS` they end the program: a closed page or a pulled cable then stops a board that
 *    has a battery too. A program that never waits is not caught by this: on a real board
 *    `while True: pass` still had its pin on 8 s later. A timer on the board that looks for the byte
 *    itself let the pin go in 0.76 s there (docs/compatibility.md, "ESP32 boards"); this page does
 *    without one, because a browser slows a hidden page's own timers.
 * 6. **It never restarts the board.** `SystemExit` ends the program quietly; left to the raw REPL it
 *    would soft-reset the board and run its own boot.py.
 *
 * Everything is one function, so nothing of it stays behind among the board's names.
 */
import { marker } from './markers';

/** What a program may import. The first four are this file's own versions. */
export const ALLOWED_MODULES = [
  'machine',
  'time',
  'neopixel',
  'sys',
  'math',
  'random',
  'gc',
  'array',
  'struct',
  'collections',
  'json',
] as const;

/** What the page sends each second while a program runs, and how long the board waits for it. */
export const KEEP_ALIVE = '.';
export const KEEP_ALIVE_MS = 1000;
export const SILENCE_MS = 5000;

/** The longest program this page sends, in bytes of UTF-8. */
export const PROGRAM_LIMIT = 8000;

/**
 * The guard's Python. `_mpb(source, code, refused, silence)` runs a program. The names in it are
 * MicroPython's own: `machine.Pin`, `PWM`, `ADC`, `Signal`, `time_pulse_us` (MP/ports/esp32/modmachine.c,
 * MP/extmod/modmachine.c), `neopixel.NeoPixel` (frozen in, MP/ports/esp32/boards/manifest.py),
 * `select.poll` on `sys.stdin.buffer`, as mpremote reads it on the board
 * (MP/tools/mpremote/mpremote/transport_serial.py#L461-L474).
 */
const GUARD = String.raw`
def _mpb(source, code, refused, silence):
    import sys, gc, time, builtins, machine, micropython
    gc.collect()
    real = __import__
    pins = {}
    pwms = []
    lights = []
    class Gone(BaseException):
        pass
    class Part:
        # A small copy of a module: what it has, and a plain sentence for what it has not.
        def __init__(self, name, parts):
            self._n = name
            for key in parts:
                setattr(self, key, parts[key])
        def __getattr__(self, key):
            raise AttributeError('this page has no ' + self._n + '.' + key)
    class Maker:
        # Makes a machine class's objects through one of the functions below, and has its constants.
        def __init__(self, make, kind):
            self._m = make
            for key in dir(kind):
                if key.isupper():
                    setattr(self, key, getattr(kind, key))
        def __call__(self, *args, **kw):
            return self._m(*args, **kw)
    def make_pin(number, *args, **kw):
        if type(number) is machine.Pin:
            if args or kw:
                number.init(*args, **kw)
            return number
        if refused is None:
            raise ValueError('this page does not know the pins of this chip')
        if number in refused:
            raise ValueError('pin %s is kept for the board itself' % number)
        pin = machine.Pin(number, *args, **kw)
        pins[number] = pin
        return pin
    def on(pin):
        return make_pin(pin)
    def make_pwm(pin, *args, **kw):
        pwm = machine.PWM(on(pin), *args, **kw)
        pwms.append(pwm)
        return pwm
    def make_adc(pin, *args, **kw):
        return machine.ADC(on(pin), *args, **kw)
    def Signal(pin, *args, **kw):
        if type(pin) is machine.Pin:
            return machine.Signal(pin, *args, **kw)
        invert = kw.pop('invert', False)
        return machine.Signal(make_pin(pin, *args, **kw), invert=invert)
    def pulse(pin, *args):
        return machine.time_pulse_us(on(pin), *args)
    def NeoPixel(pin, *args, **kw):
        light = real('neopixel').NeoPixel(on(pin), *args, **kw)
        lights.append(light)
        return light
    # The page's sign of life, one byte a second, read while the program waits.
    heard = [time.ticks_ms()]
    try:
        import select
        poll = select.poll()
        stdin = sys.stdin.buffer
        poll.register(stdin, select.POLLIN)
    except Exception:
        poll = None
    def listen():
        if poll is None:
            return
        while poll.poll(0):
            stdin.read(1)
            heard[0] = time.ticks_ms()
        if time.ticks_diff(time.ticks_ms(), heard[0]) > silence:
            raise Gone()
    def sleep_ms(ms):
        start = time.ticks_ms()
        listen()
        while True:
            left = ms - time.ticks_diff(time.ticks_ms(), start)
            if left <= 0:
                return
            time.sleep_ms(min(int(left), 50))
            listen()
    def sleep(seconds):
        sleep_ms(int(seconds * 1000))
    clock = {'sleep': sleep, 'sleep_ms': sleep_ms}
    for key in ('sleep_us', 'ticks_ms', 'ticks_us', 'ticks_cpu', 'ticks_add', 'ticks_diff', 'time', 'time_ns', 'localtime', 'gmtime', 'mktime'):
        if hasattr(time, key):
            clock[key] = getattr(time, key)
    parts = {
        'Pin': Maker(make_pin, machine.Pin),
        'PWM': Maker(make_pwm, machine.PWM),
        'ADC': Maker(make_adc, machine.ADC),
        'Signal': Signal,
        'time_pulse_us': pulse,
    }
    own = {
        'machine': Part('machine', parts),
        'sys': Part('sys', {'implementation': sys.implementation, 'platform': sys.platform, 'version': sys.version}),
        'time': Part('time', clock),
        'neopixel': Part('neopixel', {'NeoPixel': NeoPixel}),
    }
    space = {'__name__': '__main__'}
    def load(name, where=None, *rest):
        # A module's own imports are its own business.
        if where is not None and where is not space:
            return real(name, where, *rest)
        short = name[1:] if name[:1] == 'u' else name
        if short in own:
            return own[short]
        if short in ALLOWED:
            return real(short)
        raise ImportError('this page does not run programs that import ' + name)
    def refuse(*args, **kw):
        raise OSError('this page never opens files on the board, or asks for typing')
    changed = []
    def replace(key, value):
        changed.append(key)
        setattr(builtins, key, value)
    #LET_GO
    def clean():
        for light in lights:
            try:
                light.fill((0,) * light.bpp)
                light.write()
            except Exception:
                pass
        for pwm in pwms:
            try:
                pwm.deinit()
            except Exception:
                pass
        failed = 0
        for number in pins:
            pin = pins[number]
            try:
                pin.irq(handler=None)
            except Exception:
                pass
            if not let_go(pin.init, machine.Pin):
                failed += 1
        for key in changed:
            try:
                delattr(builtins, key)
            except Exception:
                pass
        return failed
    why = 'end'
    try:
        try:
            for key in ('open', 'execfile', 'input'):
                replace(key, refuse)
            replace('__import__', load)
            try:
                exec('import os', space)
                raise RuntimeError('this MicroPython cannot keep a program away from the storage')
            except ImportError:
                pass
            heard[0] = time.ticks_ms()
            exec(source, space)
        except SystemExit:
            pass
        except Gone:
            why = 'gone'
        except KeyboardInterrupt:
            why = 'stop'
        finally:
            micropython.kbd_intr(-1)
    finally:
        micropython.kbd_intr(-1)
        failed = clean()
        print('\n@mpb', code, 'off', why, ','.join([str(n) for n in sorted(pins)]) or '-', failed)
`;

/** Lets one pin go, however old the MicroPython is and whatever the pin can do. */
const LET_GO = String.raw`
def let_go(init, Pin):
    for args, kw in (((Pin.IN, Pin.PULL_DOWN), {'hold': False}), ((Pin.IN, Pin.PULL_DOWN), {}), ((Pin.IN,), {})):
        try:
            init(*args, **kw)
            return True
        except Exception:
            pass
    return False
`;

/**
 * Lets pins go in a program of its own, for after every end: what a program's `finally` did is then
 * not taken on trust alone. It answers `off`, how many it let go and how many it could not. A pin
 * that this MicroPython does not have is no failure.
 */
export const letGoProgram = (code: string, pins: readonly number[]): string => `
def _mpb(code, pins):
    from machine import Pin
${indent(LET_GO.trim())}
    failed = 0
    for number in pins:
        try:
            pin = Pin(number)
        except ValueError:
            continue
        if not let_go(pin.init, Pin):
            failed += 1
    print('\\n@mpb', code, 'off', len(pins), failed)
try:
    _mpb('${marker(code)}', (${pins.map((pin) => `${pin}, `).join('')}))
finally:
    del _mpb
`;

function indent(python: string): string {
  return python
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n');
}

/** The guard with its comments and blank lines taken out: fewer bytes for a slow cable. */
const GUARD_LINES = GUARD.replace('    #LET_GO', indent(LET_GO.trim()))
  .split('\n')
  .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'))
  .join('\n')
  .replace('ALLOWED', `(${ALLOWED_MODULES.map((name) => `'${name}'`).join(', ')})`);

/** A text as a Python string literal in plain ASCII: nothing in it can be taken for a key. */
export function pythonText(text: string): string {
  let quoted = "'";
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (char === '\n') quoted += '\\n';
    else if (char === '\\') quoted += '\\\\';
    else if (char === "'") quoted += "\\'";
    else if (code >= 0x20 && code < 0x7f) quoted += char;
    else if (code <= 0xff) quoted += `\\x${code.toString(16).padStart(2, '0')}`;
    else if (code <= 0xffff) quoted += `\\u${code.toString(16).padStart(4, '0')}`;
    else quoted += `\\U${code.toString(16).padStart(8, '0')}`;
  }
  return `${quoted}'`;
}

export interface GuardOptions {
  /** This run's own code, in its marked lines (./markers.ts). */
  readonly code: string;
  /** Pins the program may not use; null when the chip is not known: then it gets none. */
  readonly refused: readonly number[] | null;
  readonly silenceMs?: number;
}

/** A program with the guard round it, as it is sent to the board. */
export function guarded(source: string, options: GuardOptions): string {
  const { code, refused, silenceMs = SILENCE_MS } = options;
  const pins = refused === null ? 'None' : `(${refused.map((pin) => `${pin}, `).join('')})`;
  const text = pythonText(source.replaceAll('\r\n', '\n').replaceAll('\r', '\n'));
  return `${GUARD_LINES}
try:
    _mpb(${text}, '${marker(code)}', ${pins}, ${silenceMs})
finally:
    del _mpb
`;
}

/** Whether a program is short enough to send. */
export const fits = (source: string): boolean =>
  new TextEncoder().encode(source).length <= PROGRAM_LIMIT;
