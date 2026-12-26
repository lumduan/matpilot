/**
 * The hub's half of Debug on the real hub (ADR 0036): `_mp_dbg.py`, a module that only the debug
 * copy of a block program carries (./copy.ts). Before each block, the copy calls
 * `_mp_dbg(n, globals(), 'count', …, side=side)`, the same arguments as the simulation's marker
 * (ADR 0028; ../blocks/step-marks.ts). The helper prints one `@stp` line for the page (./lines.ts),
 * and pauses there when the page has asked it to: it holds every motor still and waits for the
 * page's next command on stdin, or for the hub's right button.
 *
 * Every Pybricks fact it relies on, cited at Pybricks v4.1.3 (as docs/protocol/pybricks-ble.md):
 * FW = https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/
 * MP = https://github.com/pybricks/micropython/blob/740cbf265cda4d404fef11848e3bdf32fcd24420/
 *
 * Reading the page's commands
 * - `pybricks.tools.read_input_byte(last=False, chr=False)` reads a byte of stdin without waiting
 *   and gives None when there is none; with `last=True` it reads every byte waiting and gives the
 *   last; with `chr=True` a printable byte comes as a one-letter text and any other as None:
 *   FW pybricks/tools/pb_module_tools.c#L107-L159 (in the module at #L419). It polls the same
 *   stdin buffer as the rest of MicroPython: FW bricks/_common/mphalport.c#L35-L56.
 * - The hub empties stdin as a program starts (FW lib/pbio/sys/main.c#L109-L110), so the page
 *   sends nothing before the program's `@stp hi` line. The byte 3 (Ctrl-C) never reaches stdin
 *   while a program runs: it stops the program as KeyboardInterrupt
 *   (FW bricks/_common/micropython.c#L58-L65, FW lib/pbio/sys/host.c#L271-L283). The commands are
 *   the letters `n` and `c`.
 *
 * Waiting
 * - `run_task()` with no argument says whether the run loop of `run_task` is running:
 *   FW pybricks/tools/pb_module_tools.c#L161-L168.
 * - `wait(ms)` outside the run loop waits there; inside it, it only makes something to await:
 *   FW pybricks/tools/pb_module_tools.c#L69-L105. So inside the run loop the helper waits by
 *   watching a StopWatch (`time()`: FW pybricks/tools/pb_type_stopwatch.c#L33-L40, #L79): it never
 *   awaits, so no other part of the program gets a turn while it waits, and the order in which the
 *   parts run is as without it (ADR 0028, section 2).
 * - While Python runs, even a loop that waits like that, MicroPython keeps the hub's own work
 *   going (Bluetooth, USB, the motors' control): FW bricks/_common/mpconfigport.h#L159-L164. So
 *   the page's Stop still stops the program at once, and so does the hub's stop button: both
 *   raise SystemExit in the running code (FW bricks/_common/micropython.c#L44-L56), which goes
 *   through `except Exception` (it is not an Exception), so the program's `finally` stops every
 *   motor as always.
 *
 * Holding the motors while paused
 * - `Motor.hold()` stops the motor and holds it where it is: FW pybricks/common/pb_type_motor.c
 *   #L277-L283 (`Motor.stop()`, #L179-L185, would let it turn freely: a closed claw would open).
 *   Stopping a motor first stops the drive base that uses it: FW lib/pbio/src/servo.c#L541-L552,
 *   FW lib/pbio/src/drivebase.c#L241-L265 and #L322-L323.
 * - `Motor.speed()` is the measured speed in degrees per second: FW pybricks/common/pb_type_motor.c
 *   #L252-L262; it says whether the robot was moving when the pause began.
 * - Neither waits or awaits, inside the run loop or out: both give their answer at once.
 *
 * The hub's right button
 * - `hub.buttons.pressed()` gives the set of buttons pressed now, at once:
 *   FW pybricks/common/pb_type_keypad.c#L25-L29, FW pybricks/hubs/pb_type_primehub.c#L45-L62.
 *   The stop button is the centre one (FW lib/pbio/platform/prime_hub_f4/pbsysconfig.h#L12), and
 *   the helper never changes it; the hub sets it back after every program anyway
 *   (FW lib/pbio/sys/main.c#L122).
 * - Making a `PrimeHub` sets the gyro's heading to 0 (FW pybricks/hubs/pb_type_primehub.c#L82,
 *   FW pybricks/common/pb_type_imu.c#L364-L378, FW lib/pbio/src/imu.c#L435-L448). So the helper
 *   uses the program's own `hub` when it has one (`_mp_dbg_devices`), and otherwise makes one once,
 *   at the first marker, before the program's first block has run; never later.
 *
 * Sensor readings
 * - Inside the run loop a sensor's reading is something to await (FW pybricks/common/
 *   pb_type_device.c#L87-L102, FW pybricks/tools/pb_type_async.c#L113-L151), so the helper reads
 *   sensors only in a program without run_task.
 * - A reading in another mode than the sensor's last one makes the sensor switch modes, which
 *   takes time. `reflection()` and `color()` read the colour sensor's RGB_I mode, the one it starts
 *   in (`ambient()` and `surface=False` read SHSV): FW pybricks/pupdevices/
 *   pb_type_pupdevices_colorsensor.c#L36, #L44-L96. `distance()` reads the distance sensor's DISTL
 *   mode (`presence()` LISTN): FW pybricks/pupdevices/pb_type_pupdevices_ultrasonicsensor.c#L40
 *   and #L47. The force sensor has one mode: FW pybricks/pupdevices/
 *   pb_type_pupdevices_forcesensor.c#L24-L30. ./copy.ts leaves out a sensor the program also
 *   reads in another mode, or whose lights it uses.
 * - A colour prints by its name (`Color.BLACK`): FW pybricks/parameters/pb_type_color.c#L162-L183.
 *
 * Printing
 * - The values go as JSON, made by MicroPython's `json.dumps` (MP extmod/modjson.c#L370-L385,
 *   built in on SPIKE Prime: FW bricks/_common/mpconfigport.h#L24). `globals()` is a builtin:
 *   MP py/modbuiltins.c#L705.
 * - With no computer connected, printed text is dropped at once (FW lib/pbio/sys/host.c
 *   #L345-L349, FW bricks/_common/mphalport.c#L60-L84): the debug copy started from the hub's
 *   button does not wait for anyone. With one connected, a print waits only while the hub's
 *   buffer of about two messages is full (FW lib/pbio/sys/host.c#L80-L84, #L351-L355): the reason a
 *   debug run is a little slower, and each line is kept short.
 */

/** The module's name in the program the hub is sent (./copy.ts). */
export const DEBUG_MODULE = '_mp_dbg';

/** How long the copy waits, at its first block, for the page to answer its `@stp hi` line. */
export const HELLO_MS = 500;

/** At most one reading of the sensors in this many ms while the program runs without pausing. */
export const SENSOR_MS = 100;

/**
 * A motor turning faster than this (degrees per second) when a pause begins counts as moving: the
 * page then says that the pause stopped the robot (`m` in the line, ./lines.ts).
 */
export const MOVING_DEG_S = 20;

/**
 * The module, for a copy with `steps` steps (its `@stp hi` line says how many, so the page knows
 * the copy is the one it sent). Its own names start with `_`, which no block, variable or tab can
 * (the generator reserves `_mp_dbg` and `_mp_dbg_devices`, ../blocks/generator.ts). It never
 * raises: whatever goes wrong inside it, the program runs on; only SystemExit and
 * KeyboardInterrupt go through.
 */
export function hubModule(steps: number): string {
  return `# MatPilot's debug helper (ADR 0036). Only the debug copy of a program has it.
from json import dumps
from pybricks.hubs import PrimeHub
from pybricks.parameters import Button
from pybricks.tools import StopWatch, read_input_byte, run_task, wait

_STEPS = ${Math.max(0, Math.trunc(steps))}
_HELLO_MS = ${HELLO_MS}
_SENSOR_MS = ${SENSOR_MS}
_MOVING = ${MOVING_DEG_S}
_MISSING = object()
_clock = StopWatch()
_hub = None
_motors = ()
_sensors = ()
_started = False
_pausing = False
_read_at = -_SENSOR_MS
_last = {}


def _mp_dbg_devices(hub, motors, sensors):
    # Where the program's Setup makes its devices: its hub (or None), its motors, and its sensors
    # as (port, sensor, kind).
    global _hub, _motors, _sensors
    _hub = hub
    _motors = motors
    _sensors = sensors


def _rest():
    # About 10 ms. Inside run_task, wait() would only make something to await.
    if run_task():
        start = _clock.time()
        while _clock.time() - start < 10:
            pass
    else:
        wait(10)


def _command():
    # The page's last command, if one came: n (pause at the next block) or c (go on).
    global _pausing
    c = read_input_byte(last=True, chr=True)
    if c == 'n':
        _pausing = True
        return True
    if c == 'c':
        _pausing = False
        return True
    return False


def _list(items):
    # A list, or the end of a long one, where things are added, and how many it has.
    size = len(items)
    text = repr(items[-8:])
    if size <= 8 and len(text) <= 40:
        return text
    for shown in (5, 3, 2, 1):
        text = repr(items[-shown:])
        if len(text) <= 26:
            return '[... ' + text[1:] + ' (' + str(size) + ')'
    return '[...] (' + str(size) + ')'


def _note(out, name, value):
    if isinstance(value, float):
        value = round(value, 2) if value == value and -1e9 < value < 1e9 else repr(value)
    elif isinstance(value, list):
        value = _list(value)
    elif not (value is None or isinstance(value, (bool, int, str))):
        value = repr(value)
    if isinstance(value, str) and len(value) > 40:
        value = value[:37] + '...'
    last = _last.get(name, _MISSING)
    if last is _MISSING or type(last) is not type(value) or last != value:
        _last[name] = value
        out.append(dumps(name))
        out.append(dumps(value))


def _variables(out, args, inputs):
    g = args[1] if len(args) > 1 else None
    for name in args[2:]:
        dot = name.find('.')
        if dot < 0:
            value = _MISSING if g is None else g.get(name, _MISSING)
        else:
            module = None if g is None else g.get(name[:dot])
            value = _MISSING if module is None else getattr(module, name[dot + 1:], _MISSING)
        if value is not _MISSING:
            _note(out, name, value)
    for name in inputs:
        _note(out, name, inputs[name])


def _readings(out, now, always):
    # Inside run_task a reading is something to await, so none is read there.
    global _read_at
    if run_task() or not (always or now - _read_at >= _SENSOR_MS):
        return
    _read_at = now
    for port, sensor, kind in _sensors:
        try:
            if kind == 'c':
                _note(out, '#' + port + 'r', sensor.reflection())
                _note(out, '#' + port + 'c', sensor.color())
            elif kind == 'd':
                _note(out, '#' + port + 'd', sensor.distance())
            elif kind == 'f':
                _note(out, '#' + port + 'f', sensor.force())
        except Exception:
            pass


def _say(n, flag, out):
    line = '@stp ' + str(n) + ' ' + flag
    print(line + ' [' + ','.join(out) + ']' if out else line)


def _pause(n, out):
    # Every motor holds still (the drive base stops with its motors) until the page says n or c,
    # or the hub's right button is pressed and let go.
    global _pausing
    moving = False
    for motor in _motors:
        try:
            if abs(motor.speed()) > _MOVING:
                moving = True
            motor.hold()
        except Exception:
            pass
    _say(n, 'm' if moving else 'p', out)
    while True:
        if _command():
            return
        try:
            pressed = _hub is not None and Button.RIGHT in _hub.buttons.pressed()
        except Exception:
            pressed = False
        if pressed:
            while Button.RIGHT in _hub.buttons.pressed():
                _rest()
            _pausing = True
            return
        _rest()


def _mp_dbg(*args, **inputs):
    # (n, globals(), 'name', ...), and the inputs of a block of your own by name: positional
    # only, so an input may have any name.
    global _started, _hub
    try:
        now = _clock.time()
        if not _started:
            _started = True
            # The first block has not run yet: a hub made now changes nothing the program did.
            if _hub is None:
                _hub = PrimeHub()
            print('@stp hi ' + str(_STEPS))
            while _clock.time() - now < _HELLO_MS:
                if _command():
                    break
                _rest()
        else:
            _command()
        out = []
        _variables(out, args, inputs)
        _readings(out, now, _pausing)
        if _pausing:
            _pause(args[0], out)
        else:
            _say(args[0], 'r', out)
    except Exception:
        pass
`;
}
